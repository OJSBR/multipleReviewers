/**
 * @file cypress/tests/functional/MultipleReviewers.cy.js
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * Functional tests of "Add multiple reviewers", through the workflow: the button
 * is next to "Add reviewer"; saving without reviewers shows the core error;
 * reviewers are added to and removed from the list, never twice; saving assigns
 * every reviewer of the list, each with a review request; and someone who may
 * not add reviewers gets no form.
 *
 * Parameters (--env): contextPath, adminUser, adminPassword, reviewerUser,
 * reviewerPassword (captcha on login must be off for the run). The defaults match
 * the data set of PKP's continuous integration, which has submissions in review.
 * The first test enables the plugin when it is off. The test assigns two
 * reviewers to one submission of the data set.
 */

describe('Multiple Reviewers plugin', function() {
	const contextPath = Cypress.env('contextPath') || 'publicknowledge';
	const adminUser = Cypress.env('adminUser') || 'admin';
	const adminPassword = Cypress.env('adminPassword') || 'admin';
	const reviewerUser = Cypress.env('reviewerUser') || 'agallego';
	const reviewerPassword = Cypress.env('reviewerPassword') || 'agallegoagallego';

	const row = 'multiplereviewersplugin';
	const component = '$$$call$$$/plugins/generic/multiple-reviewers/multiple-reviewers/';

	// ---- OJSBR spec helpers (padrão v2): work on OJS/OMP 3.3, 3.4 and 3.5 and in PKP's CI ----

	const pageUrl = (path) => '/index.php/' + contextPath + (path ? '/' + path : '');

	// Same as PKP's cy.waitJQuery(), which the support files of OJS 3.3 test sites may lack.
	// The Plugins tab can keep requests open for a while (the plugin gallery), hence the timeout.
	// jQuery may not be on the page yet when this runs, so the check retries on the window
	// itself instead of on a property that would resolve as undefined.
	const waitJQuery = () => cy.window({timeout: 60000}).should((win) => {
		expect(win.jQuery && win.jQuery.active, 'pending jQuery requests').to.eq(0);
	});

	// Requests carry the browser's User-Agent: OJS 3.3 drops a session whose agent changes.
	const request = (options) => cy.window({log: false}).then((win) => cy.request(Object.assign(
		{timeout: 90000},
		typeof options === 'string' ? {url: options} : options,
		{headers: Object.assign({'User-Agent': win.navigator.userAgent}, (typeof options === 'string' ? {} : options.headers) || {})}
	)));

	// Signs in through requests (the login page can re-render while it is typed into), then
	// falls back to the form when the session did not stick (OJS 3.3 cookie handling).
	const login = (username, password) => {
		cy.clearCookies();
		request(pageUrl('login')).then((response) => {
			const token = /name="csrfToken" value="([^"]+)"/.exec(response.body)[1];
			// The form posts to the URL with the language: a redirect would turn the POST into a GET.
			const action = /<form[^>]*id="login"[^>]*action="([^"]+)"/.exec(response.body)[1];
			request({method: 'POST', url: action, form: true, body: {csrfToken: token, username: username, password: password}, log: false});
		});
		cy.visit(pageUrl('submissions') + '?reload=' + Date.now());
		cy.get('body').then(($body) => {
			if ($body.find('form#login').length) {
				cy.get('form#login input[name="username"]').type(username, {delay: 0});
				cy.get('form#login input[name="password"]').type(password, {delay: 0, log: false});
				cy.get('form#login').submit();
				cy.get('form#login', {timeout: 30000}).should('not.exist');
			}
		});
	};

	// REST API calls made from the page itself, so they carry the browser's own session.
	const api = (path, options = {}) => cy.window({log: false}).then((win) => cy.wrap(
		win.fetch(path, Object.assign({credentials: 'same-origin'}, options)).then((response) => {
			if (!response.ok) {
				return response.text().then((text) => {
					throw new Error(path + ' answered ' + response.status + ': ' + text.slice(0, 300));
				});
			}
			return response.json();
		}),
		{log: false, timeout: 30000}
	));

	// The website settings page on its Plugins tab (a new query string forces a load). Load it
	// once per test: loading it again while its plugin gallery request is pending stalls the
	// web server of PKP's CI; API calls and settings modals work on the page already open.
	const openPluginsTab = () => {
		cy.visit(pageUrl('management/settings/website') + '?reload=' + Date.now() + '#plugins');
		cy.get('button[id="plugins-button"]', {timeout: 60000}).click();
		cy.get('button[id="plugins-button"]').should('have.attr', 'aria-selected', 'true');
		waitJQuery();
	};

	// Enables the plugin in the grid when it is off (never turns it off).
	const enablePlugin = (rowName) => {
		cy.get('input[id^="select-cell-' + rowName + '-enabled"]', {timeout: 30000}).then(($checkbox) => {
			if (!$checkbox.is(':checked')) {
				cy.wrap($checkbox).click();
				waitJQuery();
			}
		});
		cy.get('input[id^="select-cell-' + rowName + '-enabled"]').should('be.checked');
	};

	// Opens the settings modal from the grid, without reloading the page: a reload right
	// after saving can stall the web server of PKP's CI. The form is fetched each time.
	const openPluginSettings = (rowName, formSelector) => {
		cy.get('a[id*="-row-' + rowName + '-settings-button-"]', {timeout: 30000}).then(($link) => {
			if (!$link.is(':visible')) {
				cy.get('tr[id$="-row-' + rowName + '"] a.show_extras').first().click();
			}
		});
		// The grid may still be animating the extras row: the link is clicked once it exists.
		cy.get('a[id*="-row-' + rowName + '-settings-button-"]').first().click({force: true});
		waitJQuery();
		cy.window().should((win) => {
			expect(win.jQuery(formSelector).data('pkp.handler')).to.exist;
		});
	};

	// ---- end of helpers ----


	// The submission in the review stage whose last review round has the fewest reviewers, so
	// that there are reviewers left to select. The list of submissions has no review rounds (they
	// are not in its summary): each candidate is read in full.
	let target = null;
	const findTarget = () => {
		if (target) {
			return cy.wrap(target, {log: false});
		}
		return api(pageUrl('api/v1/submissions?stageIds=3&status=1&count=100')).then((data) => {
			const ids = (data.items || []).filter((item) => item.stageId === 3).map((item) => item.id).slice(0, 20);
			expect(ids, 'submissions in review').to.not.be.empty;
			let best = null;
			const next = (index) => {
				if (index >= ids.length) {
					expect(best, 'a submission in review with a review round').to.exist;
					target = best.target;
					return target;
				}
				return api(pageUrl('api/v1/submissions/' + ids[index])).then((submission) => {
					const rounds = (submission.reviewRounds || []).filter((round) => round.stageId === 3);
					if (rounds.length) {
						const roundId = rounds[rounds.length - 1].id;
						const assigned = (submission.reviewAssignments || []).filter((assignment) => assignment.roundId === roundId && !assignment.dateCancelled).length;
						if (!best || assigned < best.assigned) {
							best = {assigned: assigned, target: {id: submission.id, stageId: 3, reviewRoundId: roundId}};
						}
					}
					return next(index + 1);
				});
			};
			return next(0);
		});
	};

	const reviewAssignments = (submissionId) => api(pageUrl('api/v1/submissions/' + submissionId)).then((submission) => {
		return (submission.reviewAssignments || []).filter((assignment) => !assignment.dateCancelled);
	});

	const openWorkflow = (submissionId) => {
		cy.visit(pageUrl('dashboard/editorial') + '?workflowSubmissionId=' + submissionId + '&reload=' + Date.now());
		// The workflow scrolls inside its own panel: the button may be below the fold.
		cy.contains('button', 'Add multiple reviewers', {timeout: 60000}).should('exist');
	};

	const openForm = () => {
		cy.contains('button', 'Add multiple reviewers').scrollIntoView({offset: {top: -250, left: 0}}).click();
		// The form is taller than the side panel: Cypress does not count it as visible.
		cy.get('.multipleReviewers', {timeout: 60000}).should('exist');
		cy.get('.multipleReviewers .listPanel__item', {timeout: 60000}).should('have.length.greaterThan', 0);
	};

	// "Select Reviewer" of the results that are not in the list yet: the plugin hides it on the others.
	const selectButtons = () => cy.get('.multipleReviewers .listPanel__item--reviewer:not([data-mr-picked]) .listPanel__itemActions > button').filter(':contains("Select Reviewer")').not(':disabled');
	const picked = () => cy.get('.multipleReviewers .listPanel__item--reviewer[data-mr-picked]');

	before(function() {
		cy.request({url: pageUrl(''), timeout: 180000, failOnStatusCode: false});
	});

	it('Enables the plugin and shows the button next to "Add reviewer"', function() {
		login(adminUser, adminPassword);
		openPluginsTab();
		enablePlugin(row);
		findTarget().then((submission) => {
			openWorkflow(submission.id);
			cy.get('[data-cy="reviewer-manager"] button').should(($buttons) => {
				const labels = $buttons.toArray().map((button) => button.innerText.trim());
				const core = labels.indexOf('Add Reviewer');
				expect(core, '"Add Reviewer"').to.be.at.least(0);
				expect(labels[core + 1], 'the button right after "Add Reviewer"').to.eq('Add multiple reviewers');
			});
		});
	});

	it('Shows the core error when saving without reviewers', function() {
		login(adminUser, adminPassword);
		findTarget().then((submission) => {
			openWorkflow(submission.id);
			openForm();
			cy.get('.multipleReviewers form button[type="submit"]').filter(':contains("Add reviewers")').scrollIntoView({offset: {top: -250, left: 0}}).click();
			cy.get('.multipleReviewers #formErrors, .multipleReviewers .pkp_form_error', {timeout: 30000}).should('exist').and('not.be.empty');
			cy.get('.multipleReviewers__count').should('have.text', '0');
		});
	});

	it('Adds the selected reviewers to the list, once each, marks them in the results and removes them', function() {
		login(adminUser, adminPassword);
		findTarget().then((submission) => {
			openWorkflow(submission.id);
			openForm();
			selectButtons().should('have.length.greaterThan', 1);
			selectButtons().eq(0).scrollIntoView({offset: {top: -250, left: 0}}).click();
			cy.get('.multipleReviewers__count').should('have.text', '1');

			// The reviewer is marked in the results, with "In the list" in place of "Select Reviewer".
			picked().should('have.length', 1);
			picked().find('.listPanel__itemActions > .pkpButton').should('not.be.visible');
			picked().find('.listPanel__itemActions').should('have.attr', 'data-mr-label', 'In the list');

			// The same reviewer announced again is not added twice.
			cy.get('.multipleReviewers input[name="reviewerIds[]"]').first().invoke('val').then((id) => {
				cy.window().then((win) => {
					win.pkp.eventBus.$emit('selected:reviewer', {id: Number(id), fullName: 'Again'});
				});
			});
			cy.get('.multipleReviewers__count').should('have.text', '1');

			selectButtons().eq(0).scrollIntoView({offset: {top: -250, left: 0}}).click();
			cy.get('.multipleReviewers__count').should('have.text', '2');
			picked().should('have.length', 2);

			// Removed from the list: the reviewer can be selected again.
			cy.get('.multipleReviewers__item').last().find('.multipleReviewers__remove').scrollIntoView({offset: {top: -250, left: 0}}).click();
			cy.get('.multipleReviewers__count').should('have.text', '1');
			picked().should('have.length', 1);
			cy.get('.multipleReviewers__status').should('not.be.empty');
		});
	});

	it('Assigns every reviewer of the list at once', function() {
		login(adminUser, adminPassword);
		findTarget().then((submission) => {
			reviewAssignments(submission.id).then((before) => {
				openWorkflow(submission.id);
				openForm();
				const names = [];
				selectButtons().eq(0).scrollIntoView({offset: {top: -250, left: 0}}).click();
				selectButtons().eq(1).scrollIntoView({offset: {top: -250, left: 0}}).click();
				cy.get('.multipleReviewers__count').should('have.text', '2');
				cy.get('.multipleReviewers__name').each(($name) => names.push($name.text().trim()));
				cy.get('.multipleReviewers form button[type="submit"]').filter(':contains("Add reviewers")').scrollIntoView({offset: {top: -250, left: 0}}).click();
				cy.get('.multipleReviewers', {timeout: 60000}).should('not.exist');
				reviewAssignments(submission.id).then((after) => {
					expect(after, 'review assignments').to.have.length(before.length + 2);
				});
				cy.wrap(names).each((name) => {
					cy.get('[data-cy="reviewer-manager"]', {timeout: 30000}).should('contain.text', name);
				});
			});
		});
	});

	it('Gives no form to someone who may not add reviewers', function() {
		login(adminUser, adminPassword);
		findTarget().then((submission) => {
			login(reviewerUser, reviewerPassword);
			request({
				url: pageUrl(component + 'show-form') + '?submissionId=' + submission.id + '&stageId=3&reviewRoundId=' + submission.reviewRoundId,
				failOnStatusCode: false
			}).then((response) => {
				expect(JSON.stringify(response.body)).to.not.contain('multipleReviewers__selected');
			});
		});
	});
});
