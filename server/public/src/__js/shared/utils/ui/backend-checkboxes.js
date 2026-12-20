document
	.querySelectorAll(".feature-backlog-content, .issue-backlog-content")
	.forEach((content) => {
		content.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
			checkbox.disabled = true;
		});
	});
