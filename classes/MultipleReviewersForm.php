<?php

/**
 * @file plugins/generic/multipleReviewers/classes/MultipleReviewersForm.php
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class MultipleReviewersForm
 *
 * @brief The core form "Add reviewer" (advanced search) with a list of reviewers
 *        instead of one. Everything else is the core form: the search and its
 *        warnings, the message, the dates, the files, the review type and the
 *        review form. On saving, the core assigns each reviewer of the list in
 *        turn, with the same data.
 */

namespace APP\plugins\generic\multipleReviewers\classes;

use APP\core\Application;
use APP\facades\Repo;
use APP\plugins\generic\multipleReviewers\MultipleReviewersPlugin;
use APP\submission\Submission;
use APP\template\TemplateManager;
use Illuminate\Support\Facades\Mail;
use PKP\controllers\grid\users\reviewer\form\AdvancedSearchReviewerForm;
use PKP\emailTemplate\EmailTemplate;
use PKP\mail\mailables\ReviewRequest;
use PKP\mail\mailables\ReviewRequestSubsequent;
use PKP\submission\reviewRound\ReviewRound;

class MultipleReviewersForm extends AdvancedSearchReviewerForm
{
    /** Reviewers assigned in one go at most: each one is an email sent while the editor waits. */
    public const MAX_REVIEWERS = 30;

    /**
     * The core form, with the template of the plugin.
     */
    public function __construct(MultipleReviewersPlugin $plugin, Submission $submission, ReviewRound $reviewRound)
    {
        parent::__construct($submission, $reviewRound);
        $this->setTemplate($plugin->getTemplateResource('multipleReviewersForm.tpl'));
    }

    /**
     * The reviewer ids sent by the form, as positive integers, in the order they
     * were selected and without repetitions.
     */
    public static function normalizeIds(mixed $ids): array
    {
        $normalized = [];
        foreach ((array) $ids as $id) {
            if (is_scalar($id) && preg_match('/^\d+$/', trim((string) $id)) && (int) $id > 0) {
                $normalized[(int) $id] = (int) $id;
            }
        }
        return array_values($normalized);
    }

    /**
     * The core form, with the message of the template "Review request" already in
     * place: the core form fills it only when a reviewer is selected, and this
     * form shows the message from the start.
     */
    public function initData()
    {
        parent::initData();
        $messages = (array) $this->getData('reviewerMessages');
        $this->setData('personalMessage', $messages[ReviewRequest::getEmailTemplateKey()] ?? '');
    }

    /**
     * Reads the list of reviewers besides the fields of the core form.
     */
    public function readInputData()
    {
        parent::readInputData();
        $this->readUserVars(['reviewerIds']);
        $ids = self::normalizeIds($this->getData('reviewerIds'));
        $this->setData('reviewerIds', $ids);
        // The core check "a reviewer must be selected" looks at reviewerId.
        $this->setData('reviewerId', $ids[0] ?? '');
    }

    /**
     * The checks of the core form, and then each reviewer of the list: not more
     * than MAX_REVIEWERS, each one a reviewer of the journal not yet assigned to
     * the round.
     *
     * @param bool $callHooks
     *
     * @return bool
     */
    public function validate($callHooks = true)
    {
        $valid = parent::validate($callHooks);

        $ids = (array) $this->getData('reviewerIds');
        if (count($ids) > self::MAX_REVIEWERS) {
            $this->addError('reviewerIds', __('plugins.generic.multipleReviewers.error.tooMany', ['max' => self::MAX_REVIEWERS]));
            return false;
        }

        // The core sends the message as it comes and fails on an empty one.
        if (!$this->getData('skipEmail') && trim(strip_tags((string) $this->getData('personalMessage'))) === '') {
            $this->addError('personalMessage', __('email.bodyRequired'));
            $valid = false;
        }

        $context = Application::get()->getRequest()->getContext();
        foreach ($ids as $id) {
            if (!$this->_isValidReviewer($context, $this->getSubmission(), $this->getReviewRound(), $id)) {
                $user = Repo::user()->get($id);
                $this->addError('reviewerIds', __('plugins.generic.multipleReviewers.error.invalidReviewer', ['name' => $user ? $user->getFullName() : (string) $id]));
                $valid = false;
            }
        }
        return $valid;
    }

    /**
     * Assigns the reviewers of the list, one after the other, through the core form.
     *
     * @return \PKP\submission\reviewAssignment\ReviewAssignment[]
     */
    public function execute(...$functionParams)
    {
        $reviewAssignments = [];
        foreach ((array) $this->getData('reviewerIds') as $reviewerId) {
            $this->setData('reviewerId', $reviewerId);
            // The core keeps the reviewer suggestion it finds for the first reviewer.
            $this->reviewerSuggestion = null;
            $reviewAssignments[] = parent::execute(...$functionParams);
        }
        return $reviewAssignments;
    }

    /**
     * The form, with the reviewers already in the list when it is shown again
     * after an error.
     *
     * @param \PKP\core\PKPRequest $request
     * @param ?string $template
     * @param bool $display
     *
     * @return string
     */
    public function fetch($request, $template = null, $display = false)
    {
        $selected = [];
        foreach ((array) $this->getData('reviewerIds') as $id) {
            $user = Repo::user()->get($id);
            if ($user) {
                $selected[] = ['id' => (int) $id, 'fullName' => $user->getFullName()];
            }
        }

        // The form shown again after an error was not initialized.
        if ($this->getData('reviewerMessages') === null) {
            $this->setData('reviewerMessages', $this->getReviewerMessages());
        }

        TemplateManager::getManager($request)->assign([
            'selectedReviewers' => $selected,
            'maxReviewers' => self::MAX_REVIEWERS,
        ]);

        return parent::fetch($request, $template, $display);
    }

    /**
     * The messages of the templates "Review request" and "Review request,
     * subsequent round", as the core form prepares them.
     */
    protected function getReviewerMessages(): array
    {
        $mailable = $this->getMailable();
        return Repo::emailTemplate()->getCollector(Application::get()->getRequest()->getContext()->getId())
            ->filterByKeys([ReviewRequest::getEmailTemplateKey(), ReviewRequestSubsequent::getEmailTemplateKey()])
            ->getMany()
            ->mapWithKeys(fn (EmailTemplate $item) => [$item->getData('key') => Mail::compileParams($item->getLocalizedData('body'), $mailable->viewData)])
            ->toArray();
    }
}
