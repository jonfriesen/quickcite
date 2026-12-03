import siteConfigs from '../content/sites/config.js'

// Function to check if the URL matches any of our configured patterns
function getMatchingConfig(url, userSiteConfigs) {
	for (const [siteKey, siteConfig] of Object.entries(siteConfigs)) {
		// Skip disabled sites
		if (userSiteConfigs[siteKey]?.enabled === false) continue

		for (const [pageKey, pageConfig] of Object.entries(siteConfig.pages)) {
			if (pageConfig.urlPattern.test(url)) {
				return {
					siteKey,
					pageKey,
					buttonId: pageConfig.buttonId,
					prefix: userSiteConfigs[siteKey]?.prefix ?? siteConfig.prefix,
				}
			}
		}
	}
	return null
}

// Keep track of the last action for each tab
const tabActions = new Map()

// Function to send a message to the content script
function sendMessageToContentScript(tabId, action, config) {
	chrome.storage.sync.get({ formatPreference: 'markdown', buttonStyle: 'dark', siteConfigs: {} }, (items) => {
		chrome.tabs.sendMessage(
			tabId,
			{
				action: action,
				formatPreference: items.formatPreference,
				buttonStyle: items.buttonStyle,
				config: config,
				siteConfigs: items.siteConfigs,
			},
			(response) => {
				if (chrome.runtime.lastError) {
					console.log(chrome.runtime.lastError.message)
				}
			},
		)
	})
}

// Last message key (url + config) sent to each tab, so the burst of events from one load sends a single message
const lastSent = new Map()
// Pending debounced checks per tab; force bypasses the duplicate check (set when a freshly injected content script asks)
const pendingChecks = new Map()

// Function to check current URL and update button
function checkCurrentUrlAndUpdateButton(tabId, url, force = false) {
	chrome.storage.sync.get({ siteConfigs: {} }, (items) => {
		const config = getMatchingConfig(url, items.siteConfigs)
		const key = JSON.stringify([url, config])
		if (!force && lastSent.get(tabId) === key) return
		lastSent.set(tabId, key)
		const action = config ? 'updateConfig' : 'removeButtons'
		sendMessageToContentScript(tabId, action, config)
	})
}

// Debounce checks per tab, reading the tab's URL when the timer fires
function scheduleCheck(tabId, force = false) {
	const pending = pendingChecks.get(tabId)
	if (pending) clearTimeout(pending.timeout)
	const forced = force || (pending?.force ?? false)
	const timeout = setTimeout(() => {
		pendingChecks.delete(tabId)
		chrome.tabs.get(tabId, (tab) => {
			if (chrome.runtime.lastError) {
				console.log(chrome.runtime.lastError.message)
				return
			}
			checkCurrentUrlAndUpdateButton(tabId, tab.url, forced)
		})
	}, 250)
	pendingChecks.set(tabId, { timeout, force: forced })
}

// Function to handle navigation events
function handleNavigation(details) {
	if (details.frameId === 0) {
		scheduleCheck(details.tabId)
	}
}

// Listen for tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
	if (changeInfo.status === 'complete') {
		scheduleCheck(tabId)
	}
})

chrome.tabs.onRemoved.addListener((tabId) => {
	clearTimeout(pendingChecks.get(tabId)?.timeout)
	pendingChecks.delete(tabId)
	lastSent.delete(tabId)
})

// Listen for history state updates (for SPAs)
chrome.webNavigation.onHistoryStateUpdated.addListener(handleNavigation)

// Listen for completed navigations
chrome.webNavigation.onCompleted.addListener(handleNavigation)

// Listen for fragment changes
chrome.webNavigation.onReferenceFragmentUpdated.addListener(handleNavigation)

// Listen for messages from the popup and content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
	switch (request.action) {
		case 'checkCurrentUrl':
			// A content script just loaded: always answer it, even if this URL was already handled for the tab
			if (sender.tab?.id === undefined || sender.frameId !== 0) break
			scheduleCheck(sender.tab.id, true)
			break
		case 'updatePreference':
		case 'updateStyle':
		case 'updateSiteConfig':
			chrome.storage.sync.set(
				{
					[request.action === 'updatePreference' ? 'formatPreference' : request.action === 'updateStyle' ? 'buttonStyle' : 'siteConfigs']:
						request[request.action === 'updatePreference' ? 'formatPreference' : request.action === 'updateStyle' ? 'buttonStyle' : 'siteConfigs'],
				},
				() => {
					// Send update to all tabs
					chrome.tabs.query({}, (tabs) => {
						tabs.forEach((tab) => {
							chrome.storage.sync.get({ siteConfigs: {} }, (items) => {
								const config = getMatchingConfig(tab.url, items.siteConfigs)
								sendMessageToContentScript(tab.id, 'updateConfig', config)
							})
						})
					})
				},
			)
			break
	}
})

// Enable debug in development
chrome.management.getSelf(function (info) {
	if (info.installType === 'development') {
		console.log('QuickCite - verbose logging enabled')
		console.debug = console.log // Enable debug in development
	} else {
		console.debug = function () { } // Disable in production
	}
})
