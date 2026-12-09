{**
 * plugins/generic/multipleReviewers/templates/multipleReviewersForm.tpl
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * The form "Add multiple reviewers": the core reviewer search, the list of the
 * selected reviewers and the rest of the core form "Add reviewer".
 *}
{assign var="uuid" value=""|uniqid|escape}
<div id="multipleReviewers-{$uuid}" class="pkp_form multipleReviewers">
	{capture assign="selectLabel"}{translate key="editor.submission.selectReviewer"}{/capture}
	<p class="multipleReviewers__intro">{translate key="plugins.generic.multipleReviewers.intro" select=$selectLabel}</p>

	<div id="select-reviewer-{$uuid}"></div>
	<script type="text/javascript">
		pkp.registry.init(
			'select-reviewer-{$uuid}',
			'AdvancedSearchReviewerContainer',
			{$selectReviewerListData|@json_encode}
		);
	</script>

	<form class="pkp_form" id="multipleReviewersForm-{$uuid}" method="post" action="{url op="assign" submissionId=$submissionId stageId=$stageId reviewRoundId=$reviewRoundId}">
		{csrf}
		{include file="common/formErrors.tpl"}

		<div class="multipleReviewers__selected" data-max="{$maxReviewers|escape}">
			<h3 class="multipleReviewers__heading" id="multipleReviewers-heading-{$uuid}" tabindex="-1">
				{translate key="plugins.generic.multipleReviewers.selected"}
				<span class="multipleReviewers__count">{$selectedReviewers|@count}</span>
			</h3>
			<p class="multipleReviewers__empty"{if $selectedReviewers|@count} hidden{/if}>{translate key="plugins.generic.multipleReviewers.none"}</p>
			<ul class="multipleReviewers__list" aria-labelledby="multipleReviewers-heading-{$uuid}">
				{foreach from=$selectedReviewers item=reviewer}
					<li class="multipleReviewers__item" data-id="{$reviewer.id|escape}">
						<span class="multipleReviewers__name">{$reviewer.fullName|escape}</span>
						<input type="hidden" name="reviewerIds[]" value="{$reviewer.id|escape}">
						<button type="button" class="pkp_button pkp_button_offset multipleReviewers__remove" aria-label="{translate key="plugins.generic.multipleReviewers.removeName" name=$reviewer.fullName|escape}">{translate key="common.remove"}</button>
					</li>
				{/foreach}
			</ul>
			<p class="multipleReviewers__notice">{translate key="plugins.generic.multipleReviewers.sameMessage"}</p>
			<p class="multipleReviewers__status pkp_screen_reader" aria-live="polite"></p>
		</div>

		{include file="controllers/grid/users/reviewer/form/reviewerFormFooter.tpl"}

		{fbvFormButtons submitText="plugins.generic.multipleReviewers.submit"}
	</form>
</div>


<script type="text/javascript">
	$(function() {ldelim}
		$('#multipleReviewersForm-{$uuid}').pkpHandler(
			'$.pkp.controllers.grid.users.reviewer.form.AddReviewerFormHandler',
			{ldelim}
				templateUrl: {url|json_encode router=PKP\core\PKPApplication::ROUTE_COMPONENT component='grid.users.reviewer.ReviewerGridHandler' op='fetchTemplateBody' stageId=$stageId reviewRoundId=$reviewRoundId submissionId=$submissionId escape=false}
			{rdelim}
		);
		if (window.multipleReviewersForm) {ldelim}
			window.multipleReviewersForm.init({ldelim}
				formId: 'multipleReviewersForm-{$uuid}',
				lastRoundReviewerIds: {$lastRoundReviewerIds|@json_encode},
				reviewerMessages: {$reviewerMessages|@json_encode}
			{rdelim});
		{rdelim}
	{rdelim});
</script>
