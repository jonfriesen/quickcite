// Omits a missing author/date instead of rendering "undefined" or "Invalid Date"
const commitByline = ({ author, date }) => {
	const formattedDate = date ? new Date(date).toLocaleString() : ''
	if (author) return formattedDate ? `By ${author} on ${formattedDate}` : `By ${author}`
	return formattedDate ? `Committed on ${formattedDate}` : ''
}

// "Workflow #N ✅ (Status)", skipping parts that could not be read from the page
const actionRunSummary = ({ workflowName, runNumber, statusEmoji, runStatus }) => [workflowName, runNumber, statusEmoji, runStatus && `(${runStatus})`].filter(Boolean).join(' ')

const github = {
	domain: 'github.com',
	prefix: '🐙',
	pages: {
		pr: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/pull\/\d+/,
			buttonId: 'gh-pr-copy-button',
			getInfo: () => {
				const numberElement = document.querySelector('[data-component="PH_Title"] .f1-light') || document.querySelector('h1.gh-header-title > span.f1-light')
				const prNumber = numberElement ? numberElement.textContent.trim() : `#${window.location.pathname.match(/\/pull\/(\d+)/)?.[1] || ''}`
				const titleElement =
					document.querySelector('h1[data-component="Heading"] [class*="markdownTitle"]') ||
					document.querySelector('[data-component="PH_Title"] .markdown-title') ||
					document.querySelector('bdi.js-issue-title.markdown-title')
				const prTitle = titleElement ? titleElement.textContent.trim() : document.title.replace(/ by \S+ · Pull Request #\d+ · .*$/, '')
				const pathParts = window.location.pathname.split('/')
				const repo = `${pathParts[1]}/${pathParts[2]}`
				return { repo, number: prNumber, title: prTitle }
			},
			buildMarkdown: (info, url) => `[${info.repo} ${info.number}: ${info.title}](${url})`,
			buildPlaintext: (info, url) => `${info.repo} ${info.number}: ${info.title} - ${url}`,
		},
		issue: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/issues\/\d+/,
			buttonId: 'gh-issue-copy-button',
			getInfo: () => {
				const numberElement = document.querySelector('[data-component="PH_Title"] .f1-light') || document.querySelector('h1.gh-header-title > span.f1-light')
				const issueNumber = numberElement ? numberElement.textContent.trim() : `#${window.location.pathname.match(/\/issues\/(\d+)/)?.[1] || ''}`
				const titleElement = document.querySelector('[data-component="PH_Title"] .markdown-title') || document.querySelector('bdi.js-issue-title.markdown-title')
				const issueTitle = titleElement ? titleElement.textContent.trim() : document.title
				return { number: issueNumber, title: issueTitle }
			},
			buildMarkdown: (info, url) => `[${info.number}: ${info.title}](${url})`,
			buildPlaintext: (info, url) => `${info.number}: ${info.title} - ${url}`,
		},
		discussion: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/discussions\/\d+/,
			buttonId: 'gh-discussion-copy-button',
			getInfo: () => {
				const numberElement = document.querySelector('[data-component="PH_Title"] .f1-light') || document.querySelector('h1.gh-header-title > span.f1-light')
				const discussionNumber = numberElement ? numberElement.textContent.trim() : `#${window.location.pathname.match(/\/discussions\/(\d+)/)?.[1] || ''}`
				const titleElement = document.querySelector('[data-component="PH_Title"]') || document.querySelector('h1.gh-header-title')
				const discussionTitle = titleElement ? titleElement.textContent.trim().replace(discussionNumber, '').trim() : document.title
				return { number: discussionNumber, title: discussionTitle }
			},
			buildMarkdown: (info, url) => `[${info.number}: ${info.title}](${url})`,
			buildPlaintext: (info, url) => `${info.number}: ${info.title} - ${url}`,
		},
		repo: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/?$/,
			buttonId: 'gh-repo-copy-button',
			getInfo: () => {
				// Self-contained helpers: getInfo is serialized into the page by e2e tests
				const pick = (...selectors) => selectors.map((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
				const pathParts = window.location.pathname.split('/')
				// "GitHub - owner/repo: description · GitHub" or "GitHub - owner/repo · GitHub"
				const titleMatch = document.title.match(/^GitHub - ([^\s:]+\/[^\s:]+?)(?:: (.*))? · GitHub$/)
				const repo =
					document.querySelector('meta[name="octolytics-dimension-repository_nwo"]')?.content ||
					titleMatch?.[1] ||
					document.querySelector('div.AppHeader-context-full')?.textContent.replace(/\s+/g, '') ||
					`${pathParts[1]}/${pathParts[2]}`
				const repoDescription = pick('[class*="sidebarSection"] p[class*="description"]', 'p.f4.my-3') || titleMatch?.[2]?.trim() || ''
				return { title: repo, description: repoDescription }
			},
			buildMarkdown: (info, url) => `[${info.title}](${url})${info.description ? ` - ${info.description}` : ''}`,
			buildPlaintext: (info, url) => `${info.title} - ${url}${info.description ? ` (${info.description})` : ''}`,
		},
		user: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/?$/,
			buttonId: 'gh-user-copy-button',
			getInfo: () => {
				const pick = (...selectors) => selectors.map((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
				const isOrg = !!document.querySelector('meta[name="hovercard-subject-tag"][content^="organization:"]')
				const login = window.location.pathname.split('/')[1]
				// "Org Name · GitHub", "login (Display Name) · GitHub" or "login · GitHub"
				const titleName = document.title.replace(/ · GitHub$/, '').trim()
				const name = (isOrg ? pick('header h1') : pick('.vcard-fullname', '[itemprop="name"]')) || titleName.match(/^\S+ \((.+)\)$/)?.[1] || titleName || login
				const bio = isOrg ? pick('header > div > div > div.flex-1.d-flex.flex-column.gap-2 > div.color-fg-muted > div') : pick('div[data-bio-text]')
				return { name, bio }
			},
			buildMarkdown: (info, url) => `[${info.name}](${url})${info.bio ? ` - ${info.bio}` : ''}`,
			buildPlaintext: (info, url) => `${info.name} - ${url}${info.bio ? ` (${info.bio})` : ''}`,
		},
		release: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/releases\/tag\/[^\/]+/,
			buttonId: 'gh-release-copy-button',
			getInfo: () => {
				const releaseBodyElement = document.querySelector('div.Box-body')

				// Get the release title
				const titleElement = releaseBodyElement.querySelector('h1')
				const releaseTitle = titleElement ? titleElement.textContent.trim() : ''

				// Get the release tag
				const tagSvgElement = releaseBodyElement.querySelector('svg.octicon.octicon-tag')
				const spanElement = tagSvgElement ? tagSvgElement.nextElementSibling : null
				const releaseTag = spanElement ? spanElement.textContent.trim() : ''

				// Get the release date
				const dateElement = releaseBodyElement.querySelector('relative-time')
				const releaseDate = dateElement ? dateElement.getAttribute('datetime') : ''

				// Build title
				let releaseTitleAndTag = releaseTitle
				if (releaseTitle && releaseTag !== releaseTitle) {
					releaseTitleAndTag = `${releaseTag}: ${releaseTitle}`
				}

				// Get the release description
				// Note: I'm not sure if I want to include the release description
				// const descriptionElement = document.querySelector('.markdown-body')
				// const releaseDescription = descriptionElement ? descriptionElement.textContent.trim() : ''

				return {
					title: releaseTitleAndTag,
					date: releaseDate,
				}
			},
			buildMarkdown: (info, url) => {
				const formattedDate = info.date ? new Date(info.date).toLocaleDateString() : ''
				return `[${info.title}](${url}) - Released on ${formattedDate}`
			},
			buildPlaintext: (info, url) => {
				const formattedDate = info.date ? new Date(info.date).toLocaleDateString() : ''
				return `${info.title} - ${url}\nReleased on ${formattedDate}`
			},
		},
		commit: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/commit\/[a-f0-9]{40}$/,
			buttonId: 'gh-commit-copy-button',
			getInfo: () => {
				const pick = (...selectors) => selectors.map((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
				const commitTitle = pick('[class*="commitMessageContainer"] > span:first-child', '.commit-title') || document.title.replace(/ · [^·]+@[a-f0-9]+ · GitHub$/, '').trim()
				const commitHash = pick('[data-component="PH_Title"] .text-mono', '.sha.user-select-contain') || window.location.pathname.match(/\/commit\/([a-f0-9]{40})/)?.[1] || ''
				const authorName =
					pick('[class*="CommitAttributionContainer"] a[href*="/commits?author="]', '[data-testid="author-link"] a', '.commit-author') ||
					document.querySelector('[data-testid="commit-stack-avatar"]')?.alt ||
					''
				const datetime =
					document.querySelector('[data-component="PageHeader.Description"] relative-time')?.getAttribute('datetime') ||
					document.querySelector('relative-time')?.getAttribute('datetime') ||
					''
				const commitDate = Number.isNaN(Date.parse(datetime)) ? '' : datetime

				return {
					title: commitTitle,
					hash: commitHash,
					author: authorName,
					date: commitDate,
				}
			},
			buildMarkdown: (info, url) => {
				const byline = commitByline(info)
				return `[(${info.hash.slice(0, 7)}) - ${info.title}](${url})${byline ? `\n${byline}` : ''}`
			},
			buildPlaintext: (info, url) => {
				const byline = commitByline(info)
				return `(${info.hash.slice(0, 7)}) - ${info.title}\n${byline ? `${byline}\n` : ''}${url}`
			},
		},
		actions: {
			urlPattern: /^https:\/\/github\.com\/[^\/]+\/[^\/]+\/actions\/runs\/\d+$/,
			buttonId: 'gh-action-run-copy-button',
			getInfo: () => {
				const pick = (...selectors) => selectors.map((s) => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim()).find(Boolean) || ''
				const getStatus = () => {
					const isStatusLabel = (el) => el.textContent.trim() === 'Status'
					const statusLabel =
						Array.from(document.querySelectorAll('span.mb-1.d-block.text-small.color-fg-muted')).find(isStatusLabel) ||
						Array.from(document.querySelectorAll('span')).find(isStatusLabel)
					return statusLabel?.nextElementSibling?.textContent.trim() || ''
				}
				const getStatusEmoji = (status) => {
					const statusMap = {
						Queued: '⏳',
						'In progress': '🔄',
						Success: '✅',
						Failure: '❌',
						Cancelled: '🚫',
						Skipped: '⏭️',
					}
					return statusMap[status] || ''
				}

				const pathParts = window.location.pathname.split('/')
				const workflowName =
					pick('h1.PageHeader-title span.markdown-title', '[data-component="PH_Title"] [class*="markdownTitle"]', '.PageHeader-parentLink-label') ||
					document.title.replace(/ · [^·]+ · GitHub$/, '').trim()
				const runNumber = pick('h1.PageHeader-title span.color-fg-muted', '[data-component="PH_Title"] .color-fg-muted').match(/#\d+/)?.[0] || ''
				const runStatus = getStatus()
				const repoOwner = pathParts[1]
				const repoName = pathParts[2]
				const statusEmoji = getStatusEmoji(runStatus)
				return { workflowName, runStatus, runNumber, repoName, repoOwner, statusEmoji }
			},
			buildMarkdown: (info, url) => `[${info.repoOwner}/${info.repoName}: ${actionRunSummary(info)}](${url})`,
			buildPlaintext: (info, url) => `${info.repoOwner}/${info.repoName}: ${actionRunSummary(info)} - ${url}`,
		},
	},
}

export default github
