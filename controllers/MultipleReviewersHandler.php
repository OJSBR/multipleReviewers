<?php

/**
 * @file plugins/generic/multipleReviewers/controllers/MultipleReviewersHandler.php
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class MultipleReviewersHandler
 *
 * @brief Shows and saves the form "Add multiple reviewers". The access rules are
 *        those of "Add reviewer" in the core (ReviewerGridHandler): managers,
 *        section editors and assistants with access to the review stage of the
 *        submission, never someone who is an author of it.
 */

namespace APP\plugins\generic\multipleReviewers\controllers;

use APP\core\Application;
use APP\handler\Handler;
use APP\plugins\generic\multipleReviewers\classes\MultipleReviewersForm;
use APP\plugins\generic\multipleReviewers\MultipleReviewersPlugin;
use PKP\core\JSONMessage;
use PKP\core\PKPApplication;
use PKP\core\PKPRequest;
use PKP\db\DAO;
use PKP\security\authorization\internal\ReviewRoundRequiredPolicy;
use PKP\security\authorization\WorkflowStageAccessPolicy;
use PKP\security\Role;

class MultipleReviewersHandler extends Handler
{
    /** @var MultipleReviewersPlugin */
    protected $plugin;

    /**
     * Who may open and save the form: the roles that may add a reviewer in the core.
     */
    public function __construct(MultipleReviewersPlugin $plugin)
    {
        parent::__construct();
        $this->plugin = $plugin;
        $this->addRoleAssignment(
            [Role::ROLE_ID_MANAGER, Role::ROLE_ID_SITE_ADMIN, Role::ROLE_ID_SUB_EDITOR, Role::ROLE_ID_ASSISTANT],
            ['showForm', 'assign']
        );
    }

    /**
     * Access to the review stage and to the review round of the submission, as
     * for "Add reviewer" in the core.
     *
     * @param PKPRequest $request
     * @param array $args
     * @param array $roleAssignments
     *
     * @return bool
     */
    public function authorize($request, &$args, $roleAssignments)
    {
        $policy = new WorkflowStageAccessPolicy($request, $args, $roleAssignments, 'submissionId', (int) $request->getUserVar('stageId'), PKPApplication::WORKFLOW_TYPE_EDITORIAL);
        $policy->addPolicy(new ReviewRoundRequiredPolicy($request, $args, 'reviewRoundId'));
        $this->addPolicy($policy);

        if (!parent::authorize($request, $args, $roleAssignments)) {
            return false;
        }

        // As in the core, an author of the submission never assigns its reviewers,
        // even when also an editor of the journal.
        foreach ((array) $this->getAuthorizedContextObject(Application::ASSOC_TYPE_ACCESSIBLE_WORKFLOW_STAGES) as $roles) {
            if (in_array(Role::ROLE_ID_AUTHOR, (array) $roles)) {
                return false;
            }
        }
        return true;
    }

    /** The form, empty. */
    public function showForm(array $args, PKPRequest $request): JSONMessage
    {
        $form = $this->getForm();
        $form->initData();
        return new JSONMessage(true, $form->fetch($request));
    }

    /** Assigns the selected reviewers, or shows the form again with the errors. */
    public function assign(array $args, PKPRequest $request): JSONMessage
    {
        $form = $this->getForm();
        $form->readInputData();
        if ($form->validate()) {
            $form->execute();
            $json = DAO::getDataChangedEvent();
            $json->setGlobalEvent('update:decisions');
            return $json;
        }
        return new JSONMessage(true, $form->fetch($request));
    }

    /**
     * The form for the submission and the review round of the request.
     */
    protected function getForm(): MultipleReviewersForm
    {
        $form = new MultipleReviewersForm(
            $this->plugin,
            $this->getAuthorizedContextObject(Application::ASSOC_TYPE_SUBMISSION),
            $this->getAuthorizedContextObject(Application::ASSOC_TYPE_REVIEW_ROUND)
        );
        $form->setUserRoles((array) $this->getAuthorizedContextObject(Application::ASSOC_TYPE_USER_ROLES));
        return $form;
    }
}
