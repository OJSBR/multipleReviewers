/**
 * @file plugins/generic/multipleReviewers/js/multipleReviewers.js
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * The button "Add multiple reviewers" of the workflow and the list of the
 * selected reviewers of its form.
 *
 * The workflow is a compiled Vue application: the button is added to the items
 * on top of the reviewer manager (store `reviewerManager`, function
 * `getTopItems`) right after "Add reviewer", so it follows the core rules about
 * where and to whom that button is shown. It opens the plugin's form in the
 * same side panel as "Add reviewer", and the list of reviewers is refreshed
 * when the panel is closed.
 *
 * In the form, the core reviewer search announces each reviewer chosen with
 * "Select" on pkp.eventBus (`selected:reviewer`); the reviewer is added to the
 * list instead of replacing the previous one. The reviewers of the list are
 * marked in the search results ("In the list", in place of "Select"), also
 * after a new search or page of results.
 */
(function () {
	'use strict';

	var config = window.multipleReviewers || {};
	var i18n = config.i18n || {};

	function format(text, params) {
		return String(text || '').replace(/\{\$(\w+)\}/g, function (match, key) {
			return Object.prototype.hasOwnProperty.call(params || {}, key) ? params[key] : match;
		});
	}

	// ---- Form "Add multiple reviewers" ----

	window.multipleReviewersForm = {
		/**
		 * @param {Object} options formId, lastRoundReviewerIds, reviewerMessages
		 */
		init: function (options) {
			var form = document.getElementById(options.formId);
			if (!form || !window.pkp || !pkp.eventBus) {
				return;
			}
			var box = form.querySelector('.multipleReviewers__selected');
			var list = box.querySelector('.multipleReviewers__list');
			var count = box.querySelector('.multipleReviewers__count');
			var empty = box.querySelector('.multipleReviewers__empty');
			var status = box.querySelector('.multipleReviewers__status');
			var max = parseInt(box.getAttribute('data-max'), 10) || 0;
			var lastRound = (options.lastRoundReviewerIds || []).map(Number);
			var messages = options.reviewerMessages || {};

			function ids() {
				return Array.prototype.map.call(list.querySelectorAll('input[name="reviewerIds[]"]'), function (input) {
					return Number(input.value);
				});
			}

			function refresh() {
				var total = ids().length;
				count.textContent = String(total);
				empty.hidden = total > 0;
			}

			function announce(text) {
				status.textContent = '';
				window.setTimeout(function () {
					status.textContent = text;
				}, 50);
			}

			// ---- Reviewers of the list, marked in the search results ----

			var root = form.closest('.multipleReviewers') || form.parentNode;
			var names = {};

			/** The name of a reviewer of the results: the text of its title, without badges and stars. */
			function nameOf(result) {
				var title = result.querySelector('.listPanel__itemTitle');
				if (!title) {
					return '';
				}
				return Array.prototype.filter.call(title.childNodes, function (node) {
					return node.nodeType === 3;
				}).map(function (node) {
					return node.textContent;
				}).join(' ').replace(/\s+/g, ' ').trim();
			}

			function results() {
				return Array.prototype.filter.call(root.querySelectorAll('.listPanel__item--reviewer'), function (result) {
					return !box.contains(result);
				});
			}

			function isPicked(name) {
				return Object.keys(names).some(function (id) {
					return names[id] === name;
				});
			}

			function mark() {
				results().forEach(function (result) {
					var actions = result.querySelector('.listPanel__itemActions');
					if (isPicked(nameOf(result))) {
						result.setAttribute('data-mr-picked', '');
						if (actions) {
							actions.setAttribute('data-mr-label', i18n.inList || 'In the list');
						}
					} else {
						result.removeAttribute('data-mr-picked');
					}
				});
			}

			/** A short highlight, for the eye to follow what changed. */
			function flash(element, attribute) {
				element.removeAttribute(attribute);
				void element.offsetWidth;
				element.setAttribute(attribute, '');
				window.setTimeout(function () {
					element.removeAttribute(attribute);
				}, 1200);
			}

			/** The result just picked loses its button: keyboard users go on to the next reviewer to select. */
			function keepFocus(picked) {
				var active = document.activeElement;
				if (active && active !== document.body && picked && !picked.contains(active)) {
					return;
				}
				var all = results();
				var start = picked ? all.indexOf(picked) : -1;
				for (var i = 1; i <= all.length; i++) {
					var next = all[(start + i) % all.length];
					var button = next && !next.hasAttribute('data-mr-picked') ? next.querySelector('.listPanel__itemActions > .pkpButton') : null;
					if (button) {
						button.focus();
						return;
					}
				}
			}

			var lastClicked = null;
			root.addEventListener('click', function (event) {
				var button = event.target.closest && event.target.closest('.listPanel__itemActions > .pkpButton');
				lastClicked = button ? button.closest('.listPanel__item--reviewer') : null;
			}, true);

			var pending = false;
			var observer = new MutationObserver(function () {
				if (pending) {
					return;
				}
				pending = true;
				window.requestAnimationFrame(function () {
					pending = false;
					if (!document.body.contains(form)) {
						observer.disconnect();
						return;
					}
					mark();
				});
			});
			observer.observe(root, {childList: true, subtree: true});

			function text(html) {
				return String(html || '').replace(/<[^>]*>|&nbsp;|\s/g, '');
			}

			/**
			 * The message of the core template for the first reviewer of the list, as the core
			 * form does for its single reviewer: "Review request, subsequent round" for a reviewer
			 * of the previous round. A message the editor has written is never replaced.
			 */
			function setMessage(reviewerId) {
				var textarea = form.querySelector('#reviewerFormFooter [name="personalMessage"]');
				if (!textarea) {
					return;
				}
				var editor = window.tinyMCE && window.tinyMCE.EditorManager ? window.tinyMCE.EditorManager.get(textarea.id) : null;
				var current = text(editor && editor.initialized ? editor.getContent() : textarea.value);
				var untouched = current === '' || Object.keys(messages).some(function (key) {
					return text(messages[key]) === current;
				});
				if (!untouched) {
					return;
				}
				var key = lastRound.indexOf(Number(reviewerId)) !== -1 && messages.REVIEW_REQUEST_SUBSEQUENT ? 'REVIEW_REQUEST_SUBSEQUENT' : 'REVIEW_REQUEST';
				var content = messages[key];
				if (!content) {
					return;
				}
				textarea.value = content;
				if (editor && editor.initialized) {
					editor.setContent(content);
				}
				var hidden = form.querySelector('#reviewerFormFooter input[name="template"]');
				if (hidden) {
					hidden.value = key;
				}
				var select = form.querySelector('#reviewerFormFooter select[name="template"]');
				if (select && select.querySelector('option[value="' + key + '"]')) {
					select.value = key;
				}
			}

			function removeButton(item, name) {
				var button = document.createElement('button');
				button.type = 'button';
				button.className = 'pkp_button pkp_button_offset multipleReviewers__remove';
				button.textContent = i18n.remove || 'Remove';
				button.setAttribute('aria-label', format(i18n.removeName, {name: name}));
				item.appendChild(button);
			}

			function add(reviewer) {
				var id = Number(reviewer && reviewer.id);
				if (!id || ids().indexOf(id) !== -1) {
					return;
				}
				if (max && ids().length >= max) {
					return;
				}
				var first = ids().length === 0;
				var name = reviewer.fullName || String(id);
				var item = document.createElement('li');
				item.className = 'multipleReviewers__item';
				item.setAttribute('data-id', String(id));
				var label = document.createElement('span');
				label.className = 'multipleReviewers__name';
				label.textContent = name;
				var input = document.createElement('input');
				input.type = 'hidden';
				input.name = 'reviewerIds[]';
				input.value = String(id);
				item.appendChild(label);
				item.appendChild(input);
				removeButton(item, name);
				list.appendChild(item);
				names[id] = name;
				refresh();
				mark();
				flash(item, 'data-mr-new');
				flash(count, 'data-mr-pop');
				var picked = lastClicked && document.body.contains(lastClicked) ? lastClicked : null;
				lastClicked = null;
				if (picked) {
					flash(picked, 'data-mr-new');
				}
				keepFocus(picked);
				if (first) {
					setMessage(id);
				}
				announce(format(i18n.added, {name: name}));
			}

			list.addEventListener('click', function (event) {
				var button = event.target.closest('.multipleReviewers__remove');
				if (!button) {
					return;
				}
				var item = button.closest('.multipleReviewers__item');
				if (!item) {
					return;
				}
				// Keyboard users keep their place: the next reviewer, the previous one or the heading.
				var next = item.nextElementSibling || item.previousElementSibling;
				var name = item.querySelector('.multipleReviewers__name');
				delete names[item.getAttribute('data-id')];
				item.parentNode.removeChild(item);
				refresh();
				mark();
				flash(count, 'data-mr-pop');
				announce(format(i18n.removed, {name: name ? name.textContent : ''}));
				var focus = next ? next.querySelector('.multipleReviewers__remove') : box.querySelector('.multipleReviewers__heading');
				if (focus) {
					focus.focus();
				}
			});

			// The bus outlives the side panel: the listener leaves with the form.
			var listener = function (reviewer) {
				if (!document.body.contains(form)) {
					pkp.eventBus.$off('selected:reviewer', listener);
					return;
				}
				add(reviewer);
			};
			pkp.eventBus.$on('selected:reviewer', listener);
			Array.prototype.forEach.call(list.querySelectorAll('.multipleReviewers__item'), function (item) {
				var label = item.querySelector('.multipleReviewers__name');
				names[item.getAttribute('data-id')] = label ? label.textContent : '';
			});
			refresh();
			mark();
		}
	};

	// ---- Button of the workflow ----

	if (!window.pkp || !pkp.registry || !pkp.modules || !pkp.modules.vue || typeof pkp.registry.storeExtend !== 'function' || !config.component) {
		return;
	}
	var vue = pkp.modules.vue;

	pkp.registry.registerComponent('MultipleReviewersButton', {
		name: 'MultipleReviewersButton',
		props: {
			submissionId: {type: Number, required: true},
			stageId: {type: Number, required: true},
			reviewRoundId: {type: Number, required: true},
			label: {type: String, required: true}
		},
		setup: function (props) {
			var triggerDataChange = pkp.modules.useDataChanged.useDataChanged().triggerDataChange;
			function open() {
				var legacy = pkp.modules.useLegacyGridUrl.useLegacyGridUrl({
					component: config.component,
					op: 'showForm',
					params: {
						submissionId: props.submissionId,
						stageId: props.stageId,
						reviewRoundId: props.reviewRoundId
					}
				});
				legacy.openLegacyModal({title: props.label}, function () {
					triggerDataChange();
				});
			}
			return function () {
				return vue.h(vue.resolveComponent('PkpButton'), {onClick: open}, function () {
					return props.label;
				});
			};
		}
	});

	pkp.registry.storeExtend('reviewerManager', function (context) {
		var store = context.store;
		if (!store || !store.extender) {
			return;
		}
		store.extender.extendFn('getTopItems', function (items) {
			var props = store.props || {};
			var position = -1;
			(items || []).forEach(function (item, index) {
				if (item && item.props && item.props.action === 'reviewerAddReviewer') {
					position = index;
				}
			});
			// Only where the core offers "Add reviewer" (never to authors, never in a closed round).
			if (position === -1 || !props.submission || !props.reviewRoundId || !props.submissionStageId) {
				return items;
			}
			var result = items.slice();
			result.splice(position + 1, 0, {
				component: 'MultipleReviewersButton',
				props: {
					submissionId: props.submission.id,
					stageId: props.submissionStageId,
					reviewRoundId: props.reviewRoundId,
					label: i18n.button
				}
			});
			return result;
		});
	});
})();
