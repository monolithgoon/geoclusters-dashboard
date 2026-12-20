(() => {
	'use strict';

	// Summary table status text -> dropdown group
	const GROUPS = {
		untouched: ['open'],
		wip: ['partial', 'needs verification'],
		completed: ['done', "won't do"],
	};

	const OPTIONS = [
		['all', 'All statuses'],
		['untouched', 'Untouched (Open)'],
		['wip', 'WIP (Partial / Needs verification)'],
		['completed', 'Completed'],
	];

	const content = document.querySelector('.feature-backlog-content');
	if (!content) return;

	const summaryH2 = [...content.querySelectorAll('h2')].find(
		(h) => h.textContent.trim().toLowerCase() === 'summary'
	);
	if (!summaryH2) return;

	// Reuse the existing heading wrapper, or create it around the h2
	let heading = summaryH2.closest('.feature-backlog-summary-heading');
	if (!heading) {
		heading = document.createElement('div');
		heading.className = 'feature-backlog-summary-heading';
		summaryH2.replaceWith(heading);
		heading.append(summaryH2);
	}
	heading.querySelectorAll('select').forEach((el) => el.remove());

	let table = heading.nextElementSibling;
	while (table && table.tagName !== 'TABLE' && table.tagName !== 'H2') {
		table = table.nextElementSibling;
	}
	if (!table || table.tagName !== 'TABLE') return;

	const select = document.createElement('select');
	select.setAttribute('aria-label', 'Filter summary by status');
	OPTIONS.forEach(([value, label]) => select.add(new Option(label, value)));
	heading.append(select);

	const rows = [...table.querySelectorAll('tbody tr')];

	const applyFilter = () => {
		const allowed = GROUPS[select.value];
		rows.forEach((row) => {
			const status = row.cells[row.cells.length - 1].textContent.trim().toLowerCase();
			row.hidden = Boolean(allowed) && !allowed.includes(status);
		});
	};

	select.addEventListener('change', applyFilter);
	applyFilter();
})();
