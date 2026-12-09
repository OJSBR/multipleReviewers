<?php

/**
 * @file plugins/generic/multipleReviewers/MultipleReviewersPlugin.php
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class MultipleReviewersPlugin
 *
 * @brief Adds the button "Add multiple reviewers" next to "Add reviewer" in the
 *        review stage of the workflow, to assign several reviewers to a review
 *        round at once (pkp/pkp-lib#6214).
 *
 * The button is added to the reviewer manager of the workflow through the
 * extension point of its store (`getTopItems`), so it is shown exactly where
 * and to whom the core shows "Add reviewer". It opens a form of the plugin that
 * reuses the pieces of the core form: the reviewer search with its warnings
 * (already assigned, assigned to the submission in another role, affiliation of
 * the authors, reviewers of the previous round), the message to the reviewer,
 * the dates, the files and the review type. On saving, each reviewer is
 * assigned by the core form itself, one after the other, so every reviewer
 * gets the same review assignment, notification, log entry and email as when
 * added one by one. Nothing in the core is changed.
 */

namespace APP\plugins\generic\multipleReviewers;

use APP\core\Application;
use APP\plugins\generic\multipleReviewers\controllers\MultipleReviewersHandler;
use APP\template\TemplateManager;
use PKP\plugins\GenericPlugin;
use PKP\plugins\Hook;

class MultipleReviewersPlugin extends GenericPlugin
{
    /** Component of the plugin's form, as the component router names it. */
    public const COMPONENT = 'plugins.generic.multipleReviewers.MultipleReviewersHandler';

    /** Template of the editorial dashboard, where the workflow is opened. */
    public const DASHBOARD_TEMPLATE = 'dashboard/editors.tpl';

    /**
     * Registers the plugin and, when it is enabled, its hooks.
     *
     * @param string $category
     * @param string $path
     * @param ?int $mainContextId
     *
     * @return bool
     */
    public function register($category, $path, $mainContextId = null)
    {
        $success = parent::register($category, $path, $mainContextId);
        if (Application::isUnderMaintenance()) {
            return $success;
        }
        if ($success && $this->getEnabled($mainContextId)) {
            Hook::add('LoadComponentHandler', $this->loadHandler(...));
            Hook::add('TemplateManager::display', $this->addButton(...));
        }
        return $success;
    }

    /**
     * The name of the plugin in the list of plugins.
     *
     * @return string
     */
    public function getDisplayName()
    {
        return __('plugins.generic.multipleReviewers.displayName');
    }

    /**
     * The description of the plugin in the list of plugins.
     *
     * @return string
     */
    public function getDescription()
    {
        return __('plugins.generic.multipleReviewers.description');
    }

    /**
     * Serves the plugin's form.
     *
     * @param array $args [&$component, &$op, &$componentInstance]
     */
    public function loadHandler(string $hookName, array $args): bool
    {
        if ($args[0] !== self::COMPONENT) {
            return Hook::CONTINUE;
        }
        $args[2] = new MultipleReviewersHandler($this);
        return Hook::ABORT;
    }

    /**
     * Loads the button on the editorial dashboard, where the workflow is opened.
     * Who sees it is decided by the reviewer manager, as for "Add reviewer", and
     * who may use it by the handler.
     *
     * @param array $args [$templateMgr, &$template]
     */
    public function addButton(string $hookName, array $args): bool
    {
        $templateMgr = $args[0];
        if (($args[1] ?? null) !== self::DASHBOARD_TEMPLATE || !$templateMgr instanceof TemplateManager) {
            return Hook::CONTINUE;
        }
        $request = Application::get()->getRequest();
        if (!$request->getContext()) {
            return Hook::CONTINUE;
        }

        $data = json_encode([
            'component' => self::COMPONENT,
            'i18n' => [
                'button' => __('plugins.generic.multipleReviewers.button'),
                'remove' => __('common.remove'),
                'removeName' => __('plugins.generic.multipleReviewers.removeName'),
                'added' => __('plugins.generic.multipleReviewers.added'),
                'inList' => __('plugins.generic.multipleReviewers.inList'),
                'removed' => __('plugins.generic.multipleReviewers.removed'),
            ],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);

        $baseUrl = $request->getBaseUrl() . '/' . $this->getPluginPath();
        $templateMgr->addStyleSheet('multipleReviewers', $baseUrl . '/styles/multipleReviewers.css' . $this->assetQuery('styles/multipleReviewers.css'), ['contexts' => ['backend']]);
        $templateMgr->addJavaScript('multipleReviewersData', 'window.multipleReviewers = ' . $data . ';', ['inline' => true, 'contexts' => ['backend'], 'priority' => TemplateManager::STYLE_SEQUENCE_LATE]);
        $templateMgr->addJavaScript('multipleReviewers', $baseUrl . '/js/multipleReviewers.js' . $this->assetQuery('js/multipleReviewers.js'), ['contexts' => ['backend'], 'priority' => TemplateManager::STYLE_SEQUENCE_LAST]);

        return Hook::CONTINUE;
    }

    /**
     * The query string of a file of the plugin: its version and the time of the file, so that
     * browsers load the file again after an update, even within the same version.
     */
    protected function assetQuery(string $file): string
    {
        $version = $this->getCurrentVersion();
        $time = @filemtime(__DIR__ . '/' . $file);
        return '?v=' . rawurlencode(($version ? $version->getVersionString() : '0') . ($time ? '-' . $time : ''));
    }
}
