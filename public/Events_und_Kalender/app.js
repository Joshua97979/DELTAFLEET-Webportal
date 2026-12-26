const firebaseConfig = {
	apiKey: "AIzaSyA7fTPgT8yupaI9vTXUGtVmFa2B8c63rgY",
	authDomain: "deltafleet-webapp.firebaseapp.com",
	databaseURL: "https://deltafleet-webapp-default-rtdb.europe-west1.firebasedatabase.app",
	projectId: "deltafleet-webapp",
	storageBucket: "deltafleet-webapp.firebasestorage.app",
	messagingSenderId: "814587365525",
	appId: "1:814587365525:web:8448e3db68b821be2db39c"
};
firebase.initializeApp(firebaseConfig);

/* 
  ===================================================================
  Architektur-Dokumentation & Kommentare zu den wichtigsten Funktionen 
  des Fleetplanners:
  ===================================================================
  
  1. startListeners() (Echtzeit-Synchronisation):
     - Im Fleetplaner wurden Firebase `.on("value")`-Listener eingesetzt, um Datenänderungen (z.B. Setups, aktive Flotte, Benutzer) in Echtzeit über alle verbundenen Clients hinweg zu spiegeln.
     - Eingehende Remote-Änderungen aktualisieren direkt das lokale `state`-Objekt, woraufhin ein UI-Render-Zyklus angestoßen wird.

  2. render() & safeRender() (UI-Aktualisierung):
     - Der Render-Mechanismus baut die Benutzeroberfläche basierend auf dem aktuellen State dynamisch auf.
     - Um zu verhindern, dass bei Texteingaben (z.B. in Rollen- oder Wunsch-Inputs) der Fokus verloren geht, prüft `safeRender()`, ob aktuell ein Input-Feld aktiv (`activeRoleInputId`) ist, und unterdrückt den Render-Durchlauf in diesem Fall temporär.

  3. Drag & Drop Logik (assignCrew / moveShip):
     - Die HTML5 Drag-and-Drop API (`ondragstart`, `ondragover`, `ondrop`) steuert das Verschieben von Besatzungsmitgliedern und Schiffen.
     - Daten werden als JSON oder IDs via `dataTransfer` übertragen. Atomare Firebase `.update()`-Operationen gewährleisten dabei die Konsistenz über mehrere verschachtelte Datenbankpfade hinweg.
*/

const monthNames = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

/* 
  Custom Dropdown für den Anwendungswechsel im Header 
*/
(function() {
	const btn = document.getElementById("headerLeftBtn");
	const menu = document.getElementById("itemsDropdown");

	if (!btn || !menu) return;

	function showMenu() {
		menu.classList.add("show");
		menu.setAttribute("aria-hidden", "false");
	}

	function hideMenu() {
		menu.classList.remove("show");
		menu.setAttribute("aria-hidden", "true");
	}

	btn.addEventListener("click", (e) => {
		e.stopPropagation();
		menu.classList.contains("show") ? hideMenu() : showMenu();
	});

	menu.addEventListener("mousedown", (e) => {
		const item = e.target.closest(".dropdown-item");
		if (!item) return;

		const url = item.getAttribute("data-url");
		if (!url) return;

		if (e.button === 1) {
			e.preventDefault();
			window.open(url, "_blank", "noopener");
			hideMenu();
			return;
		}

		if (e.button === 0) {
			window.location.href = url;
			hideMenu();
		}
	});

	document.addEventListener("click", (e) => {
		if (!menu.classList.contains("show")) return;
		if (!btn.contains(e.target)) hideMenu();
	});

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") hideMenu();
	});
})();

/* 
  Präsenz-Logik (Online-Zähler & Tooltip) 
*/
function initPresence(user, userData) {
	if (!firebase.database) return;

	const presenceRef = firebase.database().ref("events_and_calendar/presence");
	const myPresenceRef = presenceRef.child(user.uid);
	const connectedRef = firebase.database().ref(".info/connected");

	connectedRef.on("value", (snap) => {
		if (snap.val() !== true) return;

		myPresenceRef.onDisconnect().remove();
		myPresenceRef.set({
			displayName: userData.displayName || user.email || "-",
			lastActive: firebase.database.ServerValue.TIMESTAMP
		});
	});

	presenceRef.on("value", (snap) => {
		const presenceUsers = snap.val() || {};
		const uids = Object.keys(presenceUsers);
		const count = uids.length;

		const badgeEl = document.getElementById("onlineCount");
		if (!badgeEl) return;

		const groupIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-left: 5px; vertical-align: -1px; opacity: 0.85;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>`;

		badgeEl.innerHTML = `${count} ${groupIcon}`;

		const tooltipEl = document.getElementById("online-tooltip");
		const listContainer = document.getElementById("online-users-list");

		if (listContainer) {
			listContainer.innerHTML = "";
			if (uids.length === 0) {
				const item = document.createElement("div");
				item.textContent = "Keine Benutzer online";
				listContainer.appendChild(item);
			} else {
				uids.forEach(uid => {
					const pUser = presenceUsers[uid];
					if (!pUser || !pUser.displayName) return;

					const isSelf = uid === user.uid;
					const item = document.createElement("div");
					item.style.display = "flex";
					item.style.alignItems = "center";
					item.style.gap = "6px";

					const displayNameFormatted = isSelf
						? `${escapeHtml(pUser.displayName)} <span style="opacity: 0.6; font-weight: normal;">(Du)</span>`
						: escapeHtml(pUser.displayName);

					item.innerHTML = `<span style="width: 6px; height: 6px; background-color: #00c516; border-radius: 50%; display: inline-block;"></span><span>${displayNameFormatted}</span>`;
					listContainer.appendChild(item);
				});
			}
		}

		if (!badgeEl._hasHoverListeners) {
			badgeEl._hasHoverListeners = true;

			badgeEl.onmouseenter = (e) => {
				if (!tooltipEl) return;
				tooltipEl.style.transform = 'translateX(-94%)';
				tooltipEl.classList.remove('hidden');
				tooltipEl.style.left = (e.clientX - 15) + 'px';
				tooltipEl.style.top = (e.clientY + 15) + 'px';
			};

			badgeEl.onmousemove = (e) => {
				if (!tooltipEl) return;
				if (tooltipEl.classList.contains('hidden')) return;
				tooltipEl.style.left = (e.clientX - 15) + 'px';
				tooltipEl.style.top = (e.clientY + 15) + 'px';
			};

			badgeEl.onmouseleave = () => {
				if (!tooltipEl) return;
				tooltipEl.classList.add('hidden');
			};
		}
	});
}

function escapeHtml(s) {
	return s.replace(/[&<>\"]/g, c => ({ '&': '&', '<': '<', '>': '>', '\"': '"' }[c] || c));
}

/* 
  Cookie Helper Funktionen für persistente Einstellungen 
*/
const memoryStorageFallback = new Map();

function setLocalStorage(name, value) {
	try {
		localStorage.setItem(name, value);
	} catch (_) {
		memoryStorageFallback.set(name, String(value));
	}
}

function getLocalStorage(name) {
	try {
		return localStorage.getItem(name);
	} catch (_) {
		return memoryStorageFallback.has(name) ? memoryStorageFallback.get(name) : null;
	}
}

/* 
  Event-Listen, Synchronisation & URL-Sharing
*/
let currentEventsCache = {};
let pendingSharedEventId = null;
let sharedEventFallbackTimer = null;
let hasReceivedInitialEvents = false;
let currentUserGroups = {};

function hasFleetOrAdminRole(groups = currentUserGroups) {
	if (!groups || typeof groups !== "object") return false;
	return groups.Admin === true || groups.admin === true || groups.Fleet === true || groups.fleet === true;
}

function getEventIdFromUrl() {
	const params = new URLSearchParams(window.location.search);
	const rawId = params.get("event");
	return rawId ? rawId.trim() : null;
}

function setEventUrlParam(eventId) {
	const url = new URL(window.location.href);
	if (eventId) {
		url.searchParams.set("event", String(eventId));
	} else {
		url.searchParams.delete("event");
	}
	window.history.replaceState({}, "", url.toString());
}

function clearSharedEventFallbackTimer() {
	if (!sharedEventFallbackTimer) return;
	clearTimeout(sharedEventFallbackTimer);
	sharedEventFallbackTimer = null;
}

function showEventNotFoundNotice(eventId) {
	alert(`Das Event (ID: ${eventId}) konnte nicht gefunden werden. Möglicherweise wurde es noch nicht über die API importiert oder bereits entfernt.`);
}

function focusCalendarOnEvent(eventObj) {
	if (!eventObj || !eventObj.beginn) return;
	const d = new Date(eventObj.beginn);
	if (isNaN(d.getTime())) return;

	currentCalendarDate = new Date(d.getFullYear(), d.getMonth(), 1);
	renderCalendar(getFilteredEvents());
}

function tryOpenPendingSharedEvent() {
	if (!pendingSharedEventId) return;

	const targetEvent = currentEventsCache[pendingSharedEventId];
	if (!targetEvent) return;

	const idToOpen = pendingSharedEventId;
	pendingSharedEventId = null;
	clearSharedEventFallbackTimer();

	focusCalendarOnEvent(targetEvent);
	openEventModal(targetEvent);
	setEventUrlParam(idToOpen);
}

function initSharedEventFromUrl() {
	const eventId = getEventIdFromUrl();
	if (!eventId) return;

	pendingSharedEventId = eventId;
	clearSharedEventFallbackTimer();

	// Kurz warten, falls Events noch aus Firebase laden oder der Sync-Worker gerade pollt
	sharedEventFallbackTimer = setTimeout(() => {
		if (!pendingSharedEventId) return;

		const missingId = pendingSharedEventId;
		pendingSharedEventId = null;
		sharedEventFallbackTimer = null;

		if (currentEventsCache[missingId]) {
			focusCalendarOnEvent(currentEventsCache[missingId]);
			openEventModal(currentEventsCache[missingId]);
			return;
		}

		setEventUrlParam(null);
		showEventNotFoundNotice(missingId);
	}, 5000);
}

function parseGermanDateToKey(rawValue) {
	const trimmed = String(rawValue || "").trim();
	const match = trimmed.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
	if (!match) return null;

	const day = Number(match[1]);
	const month = Number(match[2]);
	const year = Number(match[3]);
	const d = new Date(year, month - 1, day);

	if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
	return getLocalDateString(d);
}

function formatIsoDateToGerman(isoDateStr) {
	const match = String(isoDateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match) return "";
	return `${match[3]}.${match[2]}.${match[1]}`;
}

function getFilteredEvents() {
	const searchInput = document.getElementById("searchInput");
	const descInput = document.getElementById("descriptionFilterInput");
	const dateFromInput = document.getElementById("dateFromInput");
	const dateToInput = document.getElementById("dateToInput");

	const titleQuery = searchInput ? searchInput.value.trim().toLowerCase() : "";
	const descQuery = descInput ? descInput.value.trim().toLowerCase() : "";
	const fromKey = dateFromInput ? parseGermanDateToKey(dateFromInput.value) : null;
	const toKey = dateToInput ? parseGermanDateToKey(dateToInput.value) : null;
	const artFilter = getLocalStorage("event_art_filter") || "both";

	const filtered = {};
	for (const [id, event] of Object.entries(currentEventsCache)) {
		const serverId = event.server_id;
		if (artFilter === "intern" && serverId !== "1286345924439834744") continue;
		if (artFilter === "public" && serverId !== "1265012578422226954") continue;

		if (titleQuery) {
			const titel = (event.titel || "").toLowerCase();
			if (!titel.includes(titleQuery)) continue;
		}

		if (descQuery) {
			const beschreibung = (event.beschreibung || "").toLowerCase();
			const link = (event.link || "").toLowerCase();
			if (!beschreibung.includes(descQuery) && !link.includes(descQuery)) continue;
		}

		if (fromKey || toKey) {
			if (!event.beginn) continue;
			const startKey = String(event.beginn).split("T")[0];
			const endKey = event.ende ? String(event.ende).split("T")[0] : startKey;

			if (fromKey && endKey < fromKey) continue;
			if (toKey && startKey > toKey) continue;
		}

		filtered[id] = event;
	}
	return filtered;
}

function getFilteredEventsForList() {
	const filtered = getFilteredEvents();
	const hidePast = (getLocalStorage("events_hide_past") || "all") === "upcoming";
	if (!hidePast) return filtered;

	const now = Date.now();
	const result = {};
	for (const [id, event] of Object.entries(filtered)) {
		if (!event.beginn) continue;
		const endTime = event.ende ? new Date(event.ende).getTime() : NaN;
		const startTime = new Date(event.beginn).getTime();
		const referenceTime = !isNaN(endTime) ? endTime : startTime;
		const isPast = !isNaN(referenceTime) && referenceTime < now;
		if (!isPast) {
			result[id] = event;
		}
	}
	return result;
}

function initHidePastToggle() {
	const btn = document.getElementById("hidePastToggleBtn");
	const labelEl = document.getElementById("hidePastToggleText");
	if (!btn || !labelEl) return;

	let currentMode = getLocalStorage("events_hide_past") || "all";

	function updateUI() {
		if (currentMode === "upcoming") {
			labelEl.textContent = "Zukünftige";
			btn.title = "Vergangene Events ausgeblendet (Klicken zum Anzeigen aller)";
		} else {
			labelEl.textContent = "Alle";
			btn.title = "Alle Events anzeigen (Klicken zum Ausblenden vergangener)";
		}
	}

	updateUI();

	if (!btn._listenerAttached) {
		btn._listenerAttached = true;
		btn.addEventListener("click", () => {
			currentMode = currentMode === "all" ? "upcoming" : "all";
			setLocalStorage("events_hide_past", currentMode);
			updateUI();

			const filtered = getFilteredEventsForList();
			renderEventsList(filtered, true);
		});
	}
}

function initArtFilterToggle() {
	const btn = document.getElementById("artFilterToggleBtn");
	const iconEl = document.getElementById("artFilterIcon");
	const textEl = document.getElementById("artFilterText");
	if (!btn || !iconEl || !textEl) return;

	syncArtFilterButton();

	if (!btn._listenerAttached) {
		btn._listenerAttached = true;
		btn.addEventListener("click", () => {
			const currentFilter = getLocalStorage("event_art_filter") || "both";
			let nextFilter = "both";
			if (currentFilter === "both") {
				nextFilter = "intern";
			} else if (currentFilter === "intern") {
				nextFilter = "public";
			}
			setLocalStorage("event_art_filter", nextFilter);
			syncArtFilterButton();
			rerenderAllEvents();
		});
	}
}

function rerenderAllEvents() {
	const filteredList = getFilteredEventsForList();
	renderEventsList(filteredList);
	renderCalendar(getFilteredEvents());
}

function syncArtFilterButton() {
	const artBtn = document.getElementById("artFilterToggleBtn");
	const artIconEl = document.getElementById("artFilterIcon");
	const artTextEl = document.getElementById("artFilterText");
	if (!artBtn || !artIconEl || !artTextEl) return;

	const currentFilter = getLocalStorage("event_art_filter") || "both";
	if (currentFilter === "both") {
		artTextEl.textContent = "Beide";
		artIconEl.innerHTML = `<span class="filter-circle" style="background-color: #50677C;" title="Intern"></span><span class="filter-circle" style="background-color: #BF984E;" title="Public"></span>`;
		artBtn.title = "Art: Beide (Intern & Public)";
	} else if (currentFilter === "intern") {
		artTextEl.textContent = "Intern";
		artIconEl.innerHTML = `<span class="filter-circle" style="background-color: #50677C;" title="Intern"></span>`;
		artBtn.title = "Art: Nur Intern";
	} else {
		artTextEl.textContent = "Public";
		artIconEl.innerHTML = `<span class="filter-circle" style="background-color: #BF984E;" title="Public"></span>`;
		artBtn.title = "Art: Nur Public";
	}

	syncResetFiltersButton();
}

function hasActiveEventFilters() {
	const searchInput = document.getElementById("searchInput");
	const descInput = document.getElementById("descriptionFilterInput");
	const dateFromInput = document.getElementById("dateFromInput");
	const dateToInput = document.getElementById("dateToInput");
	const regSelect = document.getElementById("ownRegistrationFilter");

	const hasTitle = Boolean(searchInput && searchInput.value.trim() !== "");
	const hasDesc = Boolean(descInput && descInput.value.trim() !== "");
	const hasDateFrom = Boolean(dateFromInput && dateFromInput.value.trim() !== "");
	const hasDateTo = Boolean(dateToInput && dateToInput.value.trim() !== "");
	const artFilter = getLocalStorage("event_art_filter") || "both";
	const hasArt = artFilter !== "both";
	const hasReg = Boolean(regSelect && regSelect.value !== "all");

	return hasTitle || hasDesc || hasDateFrom || hasDateTo || hasArt || hasReg;
}

function syncResetFiltersButton() {
	const resetBtn = document.getElementById("resetFiltersBtn");
	const filterBtn = document.getElementById("filterBtn");
	const isActive = hasActiveEventFilters();

	if (resetBtn) {
		resetBtn.classList.toggle("hidden", !isActive);
	}
	if (filterBtn) {
		filterBtn.classList.toggle("has-active-filters", isActive);
	}
}

function initEventFilters() {
	const searchInput = document.getElementById("searchInput");
	const descInput = document.getElementById("descriptionFilterInput");
	const dateFromInput = document.getElementById("dateFromInput");
	const dateToInput = document.getElementById("dateToInput");
	const dateFromPicker = document.getElementById("dateFromPicker");
	const dateToPicker = document.getElementById("dateToPicker");
	const resetBtn = document.getElementById("resetFiltersBtn");

	const bindTextFilter = (input, storageKey) => {
		if (!input) return;
		const saved = getLocalStorage(storageKey);
		if (saved) input.value = saved;

		if (input._filterBound) return;
		input._filterBound = true;
		input.addEventListener("input", () => {
			setLocalStorage(storageKey, input.value);
			syncResetFiltersButton();
			rerenderAllEvents();
		});
	};

	bindTextFilter(searchInput, "event_title_filter");
	bindTextFilter(descInput, "event_desc_filter");
	bindTextFilter(dateFromInput, "event_date_from_filter");
	bindTextFilter(dateToInput, "event_date_to_filter");

	const syncPickerFromText = (textInput, pickerInput) => {
		if (!textInput || !pickerInput) return;
		const key = parseGermanDateToKey(textInput.value);
		pickerInput.value = key || "";
	};

	syncPickerFromText(dateFromInput, dateFromPicker);
	syncPickerFromText(dateToInput, dateToPicker);

	document.querySelectorAll(".date-picker-btn").forEach(btn => {
		if (btn._pickerBound) return;
		btn._pickerBound = true;

		btn.addEventListener("click", () => {
			const targetId = btn.dataset.target;
			const pickerId = btn.dataset.picker;
			const textInput = targetId ? document.getElementById(targetId) : null;
			const pickerInput = pickerId ? document.getElementById(pickerId) : null;
			if (!pickerInput) return;

			syncPickerFromText(textInput, pickerInput);
			if (typeof pickerInput.showPicker === "function") {
				pickerInput.showPicker();
				return;
			}
			pickerInput.focus();
			pickerInput.click();
		});
	});

	const bindPickerChange = (pickerInput, textInput, storageKey) => {
		if (!pickerInput || !textInput || pickerInput._pickerBound) return;
		pickerInput._pickerBound = true;

		pickerInput.addEventListener("change", () => {
			const formatted = formatIsoDateToGerman(pickerInput.value);
			textInput.value = formatted;
			setLocalStorage(storageKey, formatted);
			syncResetFiltersButton();
			rerenderAllEvents();
		});
	};

	bindPickerChange(dateFromPicker, dateFromInput, "event_date_from_filter");
	bindPickerChange(dateToPicker, dateToInput, "event_date_to_filter");

	syncResetFiltersButton();

	if (!resetBtn || resetBtn._resetBound) return;
	resetBtn._resetBound = true;
	resetBtn.addEventListener("click", () => {
		if (searchInput) searchInput.value = "";
		if (descInput) descInput.value = "";
		if (dateFromInput) dateFromInput.value = "";
		if (dateToInput) dateToInput.value = "";
		if (dateFromPicker) dateFromPicker.value = "";
		if (dateToPicker) dateToPicker.value = "";

		const regSelect = document.getElementById("ownRegistrationFilter");
		if (regSelect) regSelect.value = "all";

		setLocalStorage("event_title_filter", "");
		setLocalStorage("event_desc_filter", "");
		setLocalStorage("event_date_from_filter", "");
		setLocalStorage("event_date_to_filter", "");
		setLocalStorage("event_art_filter", "both");
		syncArtFilterButton();
		syncResetFiltersButton();
		rerenderAllEvents();
	});
}

function initEventsList() {
	if (!firebase.database) return;
	const eventsRef = firebase.database().ref("events_and_calendar/events");

	eventsRef.on("value", (snapshot) => {
		currentEventsCache = snapshot.val() || {};
		Object.keys(currentEventsCache).forEach(id => {
			if (currentEventsCache[id]) currentEventsCache[id].id = id;
		});

		const filtered = getFilteredEventsForList();
		renderEventsList(filtered);
		renderCalendar(getFilteredEvents());
		updateHeaderEventStatusBar();
		hasReceivedInitialEvents = true;
		tryOpenPendingSharedEvent();
	});

	initSortControls();
	initHidePastToggle();
}

function renderEventsList(eventsObj, animate = false) {
	const container = document.getElementById("eventsListContainer");
	if (!container) return;

	const prevRects = {};
	if (animate) {
		container.querySelectorAll('.event-card').forEach(card => {
			const id = card.dataset.id;
			if (id) {
				prevRects[id] = card.getBoundingClientRect();
			}
		});
	}

	const events = Object.values(eventsObj);
	if (events.length === 0) {
		container.innerHTML = `<div class="placeholder-content">Keine Events vorhanden.</div>`;
		return;
	}

	const dateSortDir = getLocalStorage("events_date_sort") || "asc";
	const timeSortDir = getLocalStorage("events_time_sort") || "asc";

	updateSortButtonUI("dateSortIcon", dateSortDir);
	updateSortButtonUI("timeSortIcon", timeSortDir);

	const now = Date.now();
	let nextEventId = null;
	let minTime = Infinity;
	for (const [id, ev] of Object.entries(currentEventsCache)) {
		if (!ev.beginn) continue;
		const t = new Date(ev.beginn).getTime();
		if (t >= now && t < minTime) {
			minTime = t;
			nextEventId = id;
		}
	}

	const todayStr = getLocalDateString(new Date());

	const grouped = {};
	events.forEach(event => {
		if (!event.beginn) return;
		const d = new Date(event.beginn);
		if (isNaN(d)) return;
		const dateKeyVal = getLocalDateString(d);
		const dateHeaderLabel = formatDateHeader(event.beginn);

		if (!grouped[dateKeyVal]) {
			grouped[dateKeyVal] = {
				dateKey: dateKeyVal,
				label: dateHeaderLabel,
				events: []
			};
		}
		grouped[dateKeyVal].events.push(event);
	});

	const sortedDateKeys = Object.keys(grouped).sort((a, b) => {
		if (dateSortDir === "desc") {
			return new Date(b) - new Date(a);
		}
		return new Date(a) - new Date(b);
	});

	container.innerHTML = "";

	sortedDateKeys.forEach(dateKeyVal => {
		const group = grouped[dateKeyVal];
		const isToday = group.dateKey === todayStr;
		const isPast = group.dateKey < todayStr;

		group.events.sort((a, b) => {
			const timeA = new Date(a.beginn).getTime();
			const timeB = new Date(b.beginn).getTime();
			if (timeSortDir === "desc") {
				return timeB - timeA;
			}
			return timeA - timeB;
		});

		const divider = document.createElement("div");
		divider.className = `date-divider ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}`;
		divider.innerHTML = `<span>${escapeHtml(group.label)}</span>`;
		container.appendChild(divider);

		group.events.forEach(event => {
			const style = getEventStyle(event);
			const stripeColor = style.stripeColor;
			const artName = style.artName;

			const timeStr = formatTime(event.beginn);
			const anmeldungenCount = event.anmeldungen ?? 0;
			const isNext = event.id === nextEventId;

			// Prüfung mit Berücksichtigung der Endzeit
			const endTime = event.ende ? new Date(event.ende).getTime() : NaN;
			const startTime = new Date(event.beginn).getTime();
			const referenceTime = !isNaN(endTime) ? endTime : startTime;
			const isPast = !isNaN(referenceTime) && referenceTime < now;

			const card = document.createElement("div");
			card.className = `event-card ${isNext ? 'next-event' : ''} ${isPast ? 'past' : ''}`;
			card.dataset.id = event.id;
			card.title = `ID: ${event.id}`;
			card.innerHTML = `
				<div class="event-stripe" style="background-color: ${stripeColor};">
					<span>${escapeHtml(artName)}</span>
				</div>
				<div class="event-header-row">
					<span>${escapeHtml(timeStr)}</span>
					<span>${anmeldungenCount} Anmeldungen</span>
				</div>
				<div class="event-title">${escapeHtml(event.titel || "Unbenanntes Event")}</div>
			`;
			container.appendChild(card);
		});
	});

	if (animate) {
		container.querySelectorAll('.event-card').forEach(card => {
			const id = card.dataset.id;
			const oldRect = prevRects[id];
			if (oldRect) {
				const newRect = card.getBoundingClientRect();
				const deltaX = oldRect.left - newRect.left;
				const deltaY = oldRect.top - newRect.top;

				if (deltaX !== 0 || deltaY !== 0) {
					card.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
					card.style.transition = 'none';

					requestAnimationFrame(() => {
						requestAnimationFrame(() => {
							card.style.transition = 'transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)';
							card.style.transform = 'translate(0, 0)';
						});
					});
				}
			}
		});
	}
}

function updateSortButtonUI(iconId, direction) {
	const iconEl = document.getElementById(iconId);
	if (!iconEl) return;
	if (direction === "desc") {
		iconEl.textContent = "arrow_downward";
	} else {
		iconEl.textContent = "arrow_upward";
	}
}

function initSortControls() {
	const dateBtn = document.getElementById("dateSortToggleBtn");
	const timeBtn = document.getElementById("timeSortToggleBtn");

	if (dateBtn && !dateBtn._listenerAttached) {
		dateBtn._listenerAttached = true;
		dateBtn.addEventListener("click", () => {
			const currentDir = getLocalStorage("events_date_sort") || "asc";
			const newDir = currentDir === "asc" ? "desc" : "asc";
			setLocalStorage("events_date_sort", newDir);
			renderEventsList(getFilteredEventsForList(), true);
		});
	}

	if (timeBtn && !timeBtn._listenerAttached) {
		timeBtn._listenerAttached = true;
		timeBtn.addEventListener("click", () => {
			const currentDir = getLocalStorage("events_time_sort") || "asc";
			const newDir = currentDir === "asc" ? "desc" : "asc";
			setLocalStorage("events_time_sort", newDir);
			renderEventsList(getFilteredEventsForList(), true);
		});
	}
}

function formatDateHeader(dateStr) {
	const d = new Date(dateStr);
	if (isNaN(d)) return "Datum unbekannt";
	const weekdays = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
	const wd = weekdays[d.getDay()];
	const day = String(d.getDate()).padStart(2, '0');
	const month = String(d.getMonth() + 1).padStart(2, '0');
	const year = d.getFullYear();
	return `${wd} ${day}.${month}.${year}`;
}

function formatTime(dateStr) {
	const d = new Date(dateStr);
	if (isNaN(d)) return "";
	return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
}

async function initEventSync() {
	if (!firebase.database) return;

	const db = firebase.database();
	const configRef = db.ref("events_and_calendar/config/apiKey");

	const snap = await configRef.once("value");
	if (!snap.exists()) return;

	const apiKey = snap.val();
	const url = "https://deltafleet-bot.space/api/v1/events.json";

	const workerRef = db.ref("events_and_calendar/sync_worker");
	const clientId = Math.random().toString(36).substring(2);
	let isMaster = false;

	setInterval(async () => {
		const now = Date.now();
		const workerSnap = await workerRef.once("value");
		const workerData = workerSnap.val();

		if (workerData && workerData.lastActive && (now - workerData.lastActive < 6000) && workerData.clientId !== clientId) {
			isMaster = false;
			return;
		}

		await workerRef.set({ clientId: clientId, lastActive: now });
		isMaster = true;

		await pollAndSyncEvents(url, apiKey, db);
	}, 3000);
}

async function pollAndSyncEvents(url, apiKey, db) {
	try {
		const response = await fetch(url, {
			method: 'GET',
			headers: { 'x-api-key': apiKey }
		});

		if (!response.ok) return;

		const data = await response.json();
		if (!data || !data.stand || !data.events) return;

		const metadataRef = db.ref("events_and_calendar/metadata/stand");
		const metaSnap = await metadataRef.once("value");
		if (metaSnap.exists() && metaSnap.val() === data.stand) return;

		await metadataRef.set(data.stand);

		const updates = {};
		data.events.forEach(event => {
			if (!event.id) return;
			// Key ist direkt die Event-ID für den Pfad events_and_calendar/events
			updates[event.id] = event;
		});

		if (Object.keys(updates).length === 0) return;

		// Update direkt auf dem Events-Knoten ausführen, der die .write-Regel besitzt
		await db.ref("events_and_calendar/events").update(updates);

	} catch (error) {
		console.error("Fehler beim Event-Sync:", error);
	}
}

function initLeftPanelScroll() {
	const container = document.getElementById("eventsListContainer");
	const header = document.getElementById("leftPanelHeader");
	if (!container || !header) return;

	container.addEventListener("scroll", () => {
		if (container.scrollTop > 0) {
			header.classList.add("scrolled");
		} else {
			header.classList.remove("scrolled");
		}
	});
}

/* 
  Kalender-Logik 
*/
let currentCalendarDate = new Date();
currentCalendarDate.setDate(1);

function initCalendar() {
	initCalendarControls();
	initCalendarWheel();
	initMonthPicker();
	renderCalendar(getFilteredEvents());

	if (!window._calendarResizeAttached) {
		window._calendarResizeAttached = true;
		window.addEventListener("resize", () => {
			renderCalendar(getFilteredEvents());
		});
	}
}

function initCalendarControls() {
	const prevBtn = document.getElementById("prevMonthBtn");
	const nextBtn = document.getElementById("nextMonthBtn");
	const currentBtn = document.getElementById("currentMonthBtn");

	if (currentBtn && !currentBtn._listenerAttached) {
		currentBtn._listenerAttached = true;
		currentBtn.addEventListener("click", () => {
			const targetDate = new Date();
			targetDate.setDate(1);
			const direction = targetDate > currentCalendarDate ? 'down' : 'up';
			navigateCalendar(targetDate, direction);
		});
	}

	if (prevBtn && !prevBtn._listenerAttached) {
		prevBtn._listenerAttached = true;
		prevBtn.addEventListener("click", () => {
			const newDate = new Date(currentCalendarDate);
			newDate.setMonth(newDate.getMonth() - 1);
			navigateCalendar(newDate, 'up');
		});
	}

	if (nextBtn && !nextBtn._listenerAttached) {
		nextBtn._listenerAttached = true;
		nextBtn.addEventListener("click", () => {
			const newDate = new Date(currentCalendarDate);
			newDate.setMonth(newDate.getMonth() + 1);
			navigateCalendar(newDate, 'down');
		});
	}

	if (!window._calendarKeydownAttached) {
		window._calendarKeydownAttached = true;
		document.addEventListener("keydown", (e) => {
			const eventModal = document.getElementById("eventModal");
			if (eventModal && eventModal.classList.contains("show")) return;
			
			const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : "";
			if (activeTag === "input" || activeTag === "textarea" || activeTag === "select") return;

			const isBack = e.key === "ArrowLeft" || e.key === "ArrowUp";
			const isForward = e.key === "ArrowRight" || e.key === "ArrowDown";

			if (!isBack && !isForward) return;

			e.preventDefault();
			const newDate = new Date(currentCalendarDate);
			if (isBack) {
				newDate.setMonth(newDate.getMonth() - 1);
				navigateCalendar(newDate, 'up');
			}
			if (isForward) {
				newDate.setMonth(newDate.getMonth() + 1);
				navigateCalendar(newDate, 'down');
			}
		});
	}
}

function initCalendarWheel() {
	const container = document.getElementById("calendarContainer");
	if (!container) return;
	if (container._wheelAttached) return;
	container._wheelAttached = true;

	container.addEventListener("wheel", (e) => {
		e.preventDefault();

		if (e.deltaY > 0) {
			const newDate = new Date(currentCalendarDate);
			newDate.setMonth(newDate.getMonth() + 1);
			navigateCalendar(newDate, 'down');
			return;
		}

		if (e.deltaY < 0) {
			const newDate = new Date(currentCalendarDate);
			newDate.setMonth(newDate.getMonth() - 1);
			navigateCalendar(newDate, 'up');
			return;
		}
	}, { passive: false });

	container.addEventListener("mousedown", (e) => {
		if (e.button === 1) {
			e.preventDefault();
			const currentBtn = document.getElementById("currentMonthBtn");
			if (currentBtn) {
				currentBtn.click();
			} else {
				const targetDate = new Date();
				targetDate.setDate(1);
				const direction = targetDate > currentCalendarDate ? 'down' : 'up';
				navigateCalendar(targetDate, direction);
			}
		}
	});
}

function initMonthPicker() {
	const monthBtn = document.getElementById("calendarMonthBtn");
	const dropdown = document.getElementById("monthPickerDropdown");
	const prevYearBtn = document.getElementById("pickerPrevYearBtn");
	const nextYearBtn = document.getElementById("pickerNextYearBtn");
	const yearLabel = document.getElementById("pickerYearLabel");
	const monthsGrid = document.getElementById("pickerMonthsGrid");

	if (!monthBtn || !dropdown || !prevYearBtn || !nextYearBtn || !yearLabel || !monthsGrid) return;

	let activePickerYear = currentCalendarDate.getFullYear();

	function showDropdown() {
		activePickerYear = currentCalendarDate.getFullYear();
		renderPickerMonths();
		dropdown.classList.add("show");
		dropdown.setAttribute("aria-hidden", "false");
	}

	function hideDropdown() {
		dropdown.classList.remove("show");
		dropdown.setAttribute("aria-hidden", "true");
	}

	function renderPickerMonths() {
		yearLabel.textContent = activePickerYear;
		monthsGrid.innerHTML = "";

		const monthNamesShort = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
		const now = new Date();
		const currentMonth = now.getMonth();
		const currentYear = now.getFullYear();
		const selectedMonth = currentCalendarDate.getMonth();
		const selectedYear = currentCalendarDate.getFullYear();

		monthNamesShort.forEach((name, index) => {
			const item = document.createElement("div");
			item.className = "month-picker-item";
			item.textContent = name;
			item.title = `${monthNames[index]} ${activePickerYear}`;

			if (activePickerYear === currentYear && index === currentMonth) {
				item.classList.add("current-month");
			}
			if (activePickerYear === selectedYear && index === selectedMonth) {
				item.classList.add("selected");
			}

			item.addEventListener("click", (e) => {
				e.stopPropagation();
				const targetDate = new Date(activePickerYear, index, 1);
				const direction = targetDate > currentCalendarDate ? 'down' : 'up';
				navigateCalendar(targetDate, direction);
				hideDropdown();
			});

			monthsGrid.appendChild(item);
		});
	}

	if (!monthBtn._listenerAttached) {
		monthBtn._listenerAttached = true;
		monthBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			dropdown.classList.contains("show") ? hideDropdown() : showDropdown();
		});
	}

	if (!prevYearBtn._listenerAttached) {
		prevYearBtn._listenerAttached = true;
		prevYearBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			activePickerYear--;
			renderPickerMonths();
		});
	}

	if (!nextYearBtn._listenerAttached) {
		nextYearBtn._listenerAttached = true;
		nextYearBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			activePickerYear++;
			renderPickerMonths();
		});
	}

	// Mausrad und Mittlere Maustaste im Picker
	if (!dropdown._wheelAttached) {
		dropdown._wheelAttached = true;
		dropdown.addEventListener("wheel", (e) => {
			e.preventDefault();
			if (e.deltaY < 0) {
				activePickerYear--; // Nach oben = Vergangenheit
			} else if (e.deltaY > 0) {
				activePickerYear++; // Nach unten = Zukunft
			}
			renderPickerMonths();
		}, { passive: false });

		dropdown.addEventListener("mousedown", (e) => {
			if (e.button === 1) {
				e.preventDefault();
				activePickerYear = new Date().getFullYear(); // Zurück zum aktuellen Jahr
				renderPickerMonths();
			}
		});
	}

	document.addEventListener("click", (e) => {
		if (!dropdown.classList.contains("show")) return;
		if (!monthBtn.contains(e.target) && !dropdown.contains(e.target)) {
			hideDropdown();
		}
	});

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			hideDropdown();
		}
	});
}

function getLocalDateString(d) {
	const year = d.getFullYear();
	const month = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function renderCalendar(eventsObj) {
	const container = document.getElementById("calendarContainer");
	if (!container) return;

	updateCalendarHeaderUI();
	container.innerHTML = generateCalendarHtml(currentCalendarDate, eventsObj);
	adjustCalendarOverflow();
}

function updateCalendarHeaderUI() {
	const year = currentCalendarDate.getFullYear();
	const month = currentCalendarDate.getMonth();
	const label = document.getElementById("calendarMonthLabel");
	const currentMonthBtn = document.getElementById("currentMonthBtn");

	if (currentMonthBtn) {
		const now = new Date();
		const isCurrent = year === now.getFullYear() && month === now.getMonth();
		if (isCurrent) {
			currentMonthBtn.classList.add("hidden");
		} else {
			currentMonthBtn.classList.remove("hidden");
		}
	}

	if (label) {
		label.textContent = `${monthNames[month]} ${year}`;
	}
}

function navigateCalendar(newDate, direction) {
	closeDayEventsPopup();
	
	const container = document.getElementById("calendarContainer");
	if (!container) return;

	const oldHtml = generateCalendarHtml(currentCalendarDate, getFilteredEvents());

	currentCalendarDate = newDate;
	currentCalendarDate.setDate(1);

	updateCalendarHeaderUI();
	const newHtml = generateCalendarHtml(currentCalendarDate, getFilteredEvents());

	const viewport = document.createElement("div");
	viewport.className = "calendar-viewport";

	const slider = document.createElement("div");
	slider.className = "calendar-slider";

	const pane1 = document.createElement("div");
	pane1.className = "calendar-slide-pane";

	const pane2 = document.createElement("div");
	pane2.className = "calendar-slide-pane";

	if (direction === 'down') {
		pane1.innerHTML = oldHtml;
		pane2.innerHTML = newHtml;
		slider.style.transform = "translateY(0)";
	} else {
		pane1.innerHTML = newHtml;
		pane2.innerHTML = oldHtml;
		slider.style.transform = "translateY(-50%)";
	}

	slider.appendChild(pane1);
	slider.appendChild(pane2);
	viewport.appendChild(slider);

	container.innerHTML = "";
	container.appendChild(viewport);
	adjustCalendarOverflow();

	requestAnimationFrame(() => {
		requestAnimationFrame(() => {
			slider.style.transition = "transform 0.3s cubic-bezier(0.25, 1, 0.5, 1)";
			if (direction === 'down') {
				slider.style.transform = "translateY(-50%)";
			} else {
				slider.style.transform = "translateY(0)";
			}
		});
	});

	slider.addEventListener("transitionend", () => {
		renderCalendar(getFilteredEvents());
	}, { once: true });
}

function adjustCalendarOverflow() {
	const cells = document.querySelectorAll('.calendar-day-cell');
	cells.forEach(cell => {
		const eventsContainer = cell.querySelector('.calendar-day-events');
		if (!eventsContainer) return;

		const items = Array.from(eventsContainer.querySelectorAll('.calendar-event-item'));
		if (items.length === 0) return;

		let indicator = cell.querySelector('.calendar-overflow-indicator');
		if (indicator) indicator.remove();

		items.forEach(item => {
			item.style.display = '';
			if (items.length === 1) {
				item.classList.add('single-event');
			}
		});

		if (eventsContainer.scrollHeight > eventsContainer.clientHeight && items.length === 1) {
			items[0].classList.remove('single-event');
		}

		if (eventsContainer.scrollHeight > eventsContainer.clientHeight) {
			let overflowOccurred = false;

			for (let i = items.length - 1; i >= 0; i--) {
				if (eventsContainer.scrollHeight <= eventsContainer.clientHeight) {
					break;
				}
				items[i].style.display = 'none';
				overflowOccurred = true;
			}

			if (overflowOccurred || eventsContainer.scrollHeight > eventsContainer.clientHeight) {
				indicator = document.createElement('div');
				indicator.className = 'calendar-overflow-indicator';
				indicator.textContent = '...';
				cell.appendChild(indicator);
			}
		}
	});
}

function initPanelToggle() {
	const btn = document.getElementById("panelToggleBtn");
	const iconEl = document.getElementById("panelToggleIcon");
	const leftPanel = document.getElementById("leftPanel");
	const calendarPanel = document.getElementById("calendarPanel");
	if (!btn || !iconEl || !leftPanel || !calendarPanel) return;

	let currentState = getLocalStorage("panel_view_state") || "both";

	function updateUI() {
		if (currentState === "both") {
			leftPanel.style.display = "";
			calendarPanel.style.display = "";
			leftPanel.style.flex = "0.5";
			leftPanel.style.maxWidth = "400px";
			calendarPanel.style.flex = "1";
			iconEl.innerHTML = `<svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor"><rect x="1" y="1" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2.5" y="2.5" width="11" height="9" rx="1" fill="currentColor"/></svg>`;
		} else if (currentState === "left") {
			leftPanel.style.display = "";
			calendarPanel.style.display = "none";
			leftPanel.style.flex = "1";
			leftPanel.style.maxWidth = "none";
			iconEl.innerHTML = `<svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor"><rect x="1" y="1" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2.5 2.5H7.5V11.5H2.5C1.94772 11.5 1.5 11.0523 1.5 10.5V3.5C1.5 2.94772 1.94772 2.5 2.5 2.5Z" fill="currentColor"/></svg>`;
		} else if (currentState === "right") {
			leftPanel.style.display = "none";
			calendarPanel.style.display = "";
			calendarPanel.style.flex = "1";
			iconEl.innerHTML = `<svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor"><rect x="1" y="1" width="14" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 2.5H13.5C14.0523 2.5 14.5 2.94772 14.5 3.5V10.5C14.5 11.0523 14.0523 11.5 13.5 11.5H8.5V2.5Z" fill="currentColor"/></svg>`;
		}
	}

	updateUI();

	if (!btn._listenerAttached) {
		btn._listenerAttached = true;
		btn.addEventListener("click", () => {
			if (currentState === "both") {
				currentState = "left";
			} else if (currentState === "left") {
				currentState = "right";
			} else {
				currentState = "both";
			}
			setLocalStorage("panel_view_state", currentState);
			updateUI();
			window.dispatchEvent(new Event('resize'));
		});
	}
}

function generateCalendarHtml(dateObj, eventsObj) {
	const year = dateObj.getFullYear();
	const month = dateObj.getMonth();
	const now = Date.now();

	const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

	let html = `<div class="calendar-grid">`;
	weekdays.forEach(wd => {
		html += `<div class="calendar-weekday-header">${wd}</div>`;
	});

	const firstDay = new Date(year, month, 1);
	let startDayIndex = (firstDay.getDay() + 6) % 7;

	const lastDay = new Date(year, month + 1, 0);
	const totalDaysInMonth = lastDay.getDate();

	const prevMonthLastDay = new Date(year, month, 0).getDate();
	const todayStr = getLocalDateString(new Date());

	const totalCells = 42;
	const days = [];

	for (let i = startDayIndex - 1; i >= 0; i--) {
		const dayNum = prevMonthLastDay - i;
		const d = new Date(year, month - 1, dayNum);
		days.push({ date: d, isCurrentMonth: false });
	}

	for (let i = 1; i <= totalDaysInMonth; i++) {
		const d = new Date(year, month, i);
		days.push({ date: d, isCurrentMonth: true });
	}

	const remainingCells = totalCells - days.length;
	for (let i = 1; i <= remainingCells; i++) {
		const d = new Date(year, month + 1, i);
		days.push({ date: d, isCurrentMonth: false });
	}

	const events = Object.values(eventsObj || {});

	days.forEach(cellObj => {
		const d = cellObj.date;
		const dateKeyVal = getLocalDateString(d);
		const isToday = dateKeyVal === todayStr;
		const isPast = dateKeyVal < todayStr;

		const cellClass = `calendar-day-cell ${cellObj.isCurrentMonth ? '' : 'other-month'} ${isToday ? 'today' : ''} ${isPast ? 'past' : ''}`;

		const dayEvents = events.filter(ev => {
			if (!ev.beginn) return false;
			const startStr = ev.beginn.split('T')[0];
			const endStr = ev.ende ? ev.ende.split('T')[0] : startStr;
			return dateKeyVal >= startStr && dateKeyVal <= endStr;
		});

		dayEvents.sort((a, b) => new Date(a.beginn).getTime() - new Date(b.beginn).getTime());

		html += `<div class="${cellClass}" data-date-key="${dateKeyVal}">`;
		html += `<div class="calendar-day-number">${d.getDate()}</div>`;
		html += `<div class="calendar-day-events">`;

		dayEvents.forEach(event => {
			const isSingle = dayEvents.length === 1;

			const endTime = event.ende ? new Date(event.ende).getTime() : NaN;
			const startTime = new Date(event.beginn).getTime();
			const referenceTime = !isNaN(endTime) ? endTime : startTime;
			const isEventPast = !isNaN(referenceTime) && referenceTime < now;

			const eventItemClass = `calendar-event-item ${cellObj.isCurrentMonth ? '' : 'other-month-event'} ${isSingle ? 'single-event' : ''} ${isEventPast ? 'past' : ''}`;

			const style = getEventStyle(event);
			const stripeColor = style.stripeColor;

			const dEv = new Date(event.beginn);
			const timeStr = !isNaN(dEv) ? dEv.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';

			html += `
				<div class="${eventItemClass}" data-id="${event.id}" style="border-left-color: ${stripeColor};" title="${escapeHtml((timeStr ? timeStr + ' ' : '') + (event.titel || ''))}">
					<div class="calendar-event-title"><span style="font-weight: bold; margin-right: 4px;">${escapeHtml(timeStr)}</span>${escapeHtml(event.titel || "Unbenanntes Event")}</div>
				</div>
			`;
		});

		html += `</div></div>`;
	});

	html += `</div>`;
	return html;
}

function getEventStyle(event) {
	const serverId = event.server_id;

	if (serverId === "1265012578422226954") {
		return { stripeColor: "#BF984E", artName: "Public" };
	}

	if (serverId === "1286345924439834744") {
		return { stripeColor: "#50677C", artName: "Intern" };
	}

	return {
		stripeColor: "#888888",
		artName: event.art_name || event.art || "Event"
	};
}

function initApiKeyModal() {
	const btn = document.getElementById("apiKeyBtn");
	const modal = document.getElementById("apiKeyModal");
	const cancelBtn = document.getElementById("cancelApiKeyBtn");
	const saveBtn = document.getElementById("saveApiKeyBtn");
	const input = document.getElementById("apiKeyInput");
	const toggleVisibilityBtn = document.getElementById("toggleApiKeyVisibility");
	const toggleIcon = document.getElementById("apiKeyToggleIcon");

	if (!btn || !modal || !cancelBtn || !saveBtn || !input) return;

	function closeModal() {
		modal.classList.add("hidden");
		input.value = "";
		if (input) input.type = "password";
		if (toggleIcon) toggleIcon.textContent = "visibility";
	}

	btn.addEventListener("click", async () => {
		if (!firebase.database) return;
		try {
			const snap = await firebase.database().ref("events_and_calendar/config/apiKey").once("value");
			input.value = snap.exists() ? snap.val() : "";
		} catch (err) {
			console.error("Fehler beim Laden des API-Keys:", err);
			input.value = "";
		}
		modal.classList.remove("hidden");
		input.type = "password";
		if (toggleIcon) toggleIcon.textContent = "visibility";
		input.focus();
	});

	if (toggleVisibilityBtn && toggleIcon && input) {
		toggleVisibilityBtn.addEventListener("click", () => {
			if (input.type === "password") {
				input.type = "text";
				toggleIcon.textContent = "visibility_off";
			} else {
				input.type = "password";
				toggleIcon.textContent = "visibility";
			}
		});
	}

	cancelBtn.addEventListener("click", closeModal);

	let downTarget = null;
	modal.addEventListener("mousedown", (e) => {
		downTarget = e.target;
	});

	modal.addEventListener("click", (e) => {
		if (e.target !== modal || downTarget !== modal) return;
		closeModal();
	});

	saveBtn.addEventListener("click", async () => {
		const newKey = input.value.trim();
		if (!newKey) {
			alert("Bitte gib einen gültigen API-Key ein.");
			return;
		}

		if (!firebase.database) return;
		try {
			await firebase.database().ref("events_and_calendar/config/apiKey").set(newKey);
			alert("API-Key erfolgreich aktualisiert.");
			closeModal();
		} catch (err) {
			console.error("Fehler beim Speichern des API-Keys:", err);
			alert("Fehler beim Speichern. Stelle sicher, dass du Admin-Rechte besitzt.");
		}
	});

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			closeModal();
		}
	});
}

/* 
  Event-Modal Logik (Einheitlich für Liste und Kalender) 
*/
let currentOpenEventId = null;

function getChronologicalEvents() {
	const events = Object.values(currentEventsCache).filter(ev => ev.beginn);
	events.sort((a, b) => new Date(a.beginn).getTime() - new Date(b.beginn).getTime());
	return events;
}

function closeEventModal() {
	const modal = document.getElementById("eventModal");
	if (!modal) return;
	modal.classList.remove("show");
	currentOpenEventId = null;
	pendingSharedEventId = null;
	clearSharedEventFallbackTimer();
	setEventUrlParam(null);
}

function initEventModal() {
	const modal = document.getElementById("eventModal");
	const closeBtn = document.getElementById("btnCloseEventModal");
	const closeBottomBtn = document.getElementById("btnCloseEventModalBottom");
	const prevBtn = document.getElementById("prevEventBtn");
	const nextBtn = document.getElementById("nextEventBtn");
	const copyLinkBtn = document.getElementById("copyEventLinkBtn");

	if (!modal) return;

	let downTarget = null;
	modal.addEventListener("mousedown", (e) => {
		downTarget = e.target;
	});

	modal.addEventListener("click", (e) => {
		if (e.target !== modal || downTarget !== modal) return;
		closeEventModal();
	});

	if (closeBtn) {
		closeBtn.addEventListener("click", () => {
			closeEventModal();
		});
	}

	let copyLinkResetTimer = null;

	if (copyLinkBtn && !copyLinkBtn._listenerAttached) {
		copyLinkBtn._listenerAttached = true;

		copyLinkBtn.addEventListener("click", async () => {
			if (!currentOpenEventId) return;

			setEventUrlParam(currentOpenEventId);
			const shareUrl = window.location.href;

			try {
				await navigator.clipboard.writeText(shareUrl);
				copyLinkBtn.classList.add("is-copied");

				if (copyLinkResetTimer) {
					clearTimeout(copyLinkResetTimer);
				}

				copyLinkResetTimer = setTimeout(() => {
					copyLinkBtn.classList.remove("is-copied");
					copyLinkResetTimer = null;
				}, 1500);
			} catch (err) {
				prompt("Event-Link kopieren:", shareUrl);
			}
		});
	}

	if (prevBtn) {
		prevBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			navigateEvent(-1);
		});
	}

	if (nextBtn) {
		nextBtn.addEventListener("click", (e) => {
			e.stopPropagation();
			navigateEvent(1);
		});
	}

	document.addEventListener("keydown", (e) => {
		if (!modal.classList.contains("show")) return;
		if (e.key === "Escape") {
			closeEventModal();
		} else if (e.key === "ArrowLeft") {
			navigateEvent(-1);
		} else if (e.key === "ArrowRight") {
			navigateEvent(1);
		}
	});

	// Event Delegation für Klicks in der linken Event-Liste
	const listContainer = document.getElementById("eventsListContainer");
	if (listContainer && !listContainer._clickAttached) {
		listContainer._clickAttached = true;
		listContainer.addEventListener("click", (e) => {
			const card = e.target.closest(".event-card");
			if (!card) return;
			const eventId = card.dataset.id;
			if (!eventId || !currentEventsCache[eventId]) return;
			openEventModal(currentEventsCache[eventId]);
		});
	}

	// Event Delegation für Klicks im Kalender rechts
	const calendarContainer = document.getElementById("calendarContainer");
	if (calendarContainer && !calendarContainer._clickAttached) {
		calendarContainer._clickAttached = true;
		calendarContainer.addEventListener("click", (e) => {
			const item = e.target.closest(".calendar-event-item");
			if (!item) return;
			const eventId = item.dataset.id;
			if (!eventId || !currentEventsCache[eventId]) return;
			closeDayEventsPopup();
			openEventModal(currentEventsCache[eventId]);
		});
	}
}

function navigateEvent(direction) {
	const chronological = getChronologicalEvents();
	if (chronological.length === 0) return;

	let currentIndex = chronological.findIndex(ev => ev.id === currentOpenEventId);
	if (currentIndex === -1) {
		currentIndex = 0;
	}

	let newIndex = currentIndex + direction;
	if (newIndex < 0) {
		newIndex = chronological.length - 1; // Am Anfang angekommen -> zum letzten springen (Loop)
	} else if (newIndex >= chronological.length) {
		newIndex = 0; // Am Ende angekommen -> zum ersten springen (Loop)
	}

	openEventModal(chronological[newIndex]);
}

function initDayEventsPopup() {
	const popup = document.getElementById("dayEventsPopup");
	const closeBtn = document.getElementById("btnCloseDayPopup");
	const calendarContainer = document.getElementById("calendarContainer");

	if (!popup || !calendarContainer) return;

	if (closeBtn && !closeBtn._listenerAttached) {
		closeBtn._listenerAttached = true;
		closeBtn.addEventListener("click", closeDayEventsPopup);
	}

	if (!calendarContainer._clickAttachedPopup) {
		calendarContainer._clickAttachedPopup = true;
		calendarContainer.addEventListener("click", (e) => {
			// Wenn ein einzelnes Event direkt angeklickt wird -> normales Event-Modal öffnen
			const eventItem = e.target.closest(".calendar-event-item");
			if (eventItem) {
				return; // Wird bereits durch initEventModal behandelt
			}

			// Tageskachel oder Overflow-Indikator angeklickt
			const dayCell = e.target.closest(".calendar-day-cell");
			if (!dayCell) return;

			const dateKey = dayCell.dataset.dateKey;
			if (!dateKey) return;

			openDayEventsPopup(dateKey, dayCell);
		});
	}

	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") {
			closeDayEventsPopup();
		}
	});

	document.addEventListener("click", (e) => {
		if (!popup.classList.contains("show")) return;
		if (!popup.contains(e.target) && !e.target.closest(".calendar-day-cell")) {
			closeDayEventsPopup();
		}
	});
}

function openDayEventsPopup(dateKey, cellElement) {
	const popup = document.getElementById("dayEventsPopup");
	const titleEl = document.getElementById("dayPopupTitle");
	const bodyEl = document.getElementById("dayPopupBody");
	const calendarPanel = document.getElementById("calendarPanel");

	if (!popup || !titleEl || !bodyEl || !calendarPanel) return;

	// Toggle-Logik: Wenn dasselbe Datum bereits geöffnet ist, wieder schließen
	if (popup.classList.contains("show") && popup.dataset.activeDateKey === dateKey) {
		closeDayEventsPopup();
		return;
	}

	const [year, month, day] = dateKey.split('-').map(Number);
	const d = new Date(year, month - 1, day);

	const weekdays = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
	const wd = weekdays[d.getDay()];
	const dateFormatted = d.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });

	titleEl.textContent = `${wd} ${dateFormatted}`;
	bodyEl.innerHTML = "";

	const events = Object.values(getFilteredEvents());
	const dayEvents = events.filter(ev => {
		if (!ev.beginn) return false;
		const startStr = ev.beginn.split('T')[0];
		const endStr = ev.ende ? ev.ende.split('T')[0] : startStr;
		return dateKey >= startStr && dateKey <= endStr;
	});
	dayEvents.sort((a, b) => new Date(a.beginn).getTime() - new Date(b.beginn).getTime());

	if (dayEvents.length === 0) {
		bodyEl.innerHTML = `<div style="color: #888; font-size: 0.9em; text-align: center; padding: 10px;">Keine Events an diesem Tag.</div>`;
	} else {
		dayEvents.forEach(event => {
			const style = getEventStyle(event);
			const timeStr = formatTime(event.beginn);
			const anmeldungenCount = event.anmeldungen ?? 0;

			const card = document.createElement("div");
			card.className = "day-popup-event-card";
			card.innerHTML = `
				<div class="day-popup-event-stripe" style="background-color: ${style.stripeColor};">
					<span>${escapeHtml(style.artName)}</span>
				</div>
				<div class="day-popup-event-header">
					<span>${escapeHtml(timeStr)}</span>
					<span>${anmeldungenCount} Anmeldungen</span>
				</div>
				<div class="day-popup-event-title">${escapeHtml(event.titel || "Unbenanntes Event")}</div>
			`;
			card.addEventListener("click", () => {
				closeDayEventsPopup();
				openEventModal(event);
			});
			bodyEl.appendChild(card);
		});
	}

	popup.dataset.activeDateKey = dateKey;
	popup.classList.add("show");

	// Positionierung mit automatischem Sichtbarkeits-Check
	const panelRect = calendarPanel.getBoundingClientRect();
	const cellRect = cellElement.getBoundingClientRect();
	const popupRect = popup.getBoundingClientRect();

	let left = cellRect.right - panelRect.left + 8;
	let top = cellRect.top - panelRect.top;

	if (left + popupRect.width > panelRect.width - 15) {
		left = cellRect.left - panelRect.left - popupRect.width - 8;
	}

	if (top + popupRect.height > panelRect.height - 15) {
		top = panelRect.height - popupRect.height - 15;
	}
	if (top < 15) top = 15;

	popup.style.left = left + "px";
	popup.style.top = top + "px";
}

function closeDayEventsPopup() {
	const popup = document.getElementById("dayEventsPopup");
	if (popup) {
		popup.classList.remove("show");
		delete popup.dataset.activeDateKey;
	}
}

/* ===================================================
   Discord Profil High-Performance Loader & Cache
   =================================================== */

const discordApiBase = "https://gatecord.com/wp-json/discord/profile/";
const DISCORD_CACHE_PREFIX = "discord_cache_v2_";
const DISCORD_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 Stunden TTL
const DISCORD_MAX_CONCURRENT = 5; // Max. 5 parallele Requests

function getAvatarUrl(data) {
	const userId = encodeURIComponent(String(data.id));

	if (data.avatar) {
		const avatarHash = encodeURIComponent(String(data.avatar));
		const extension = String(data.avatar).startsWith('a_') ? 'gif' : 'png';
		return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${extension}?size=32`;
	}

	const discriminator = Number(data.discriminator);
	if (Number.isFinite(discriminator) && discriminator > 0) {
		return `https://cdn.discordapp.com/embed/avatars/${discriminator % 5}.png?size=32`;
	}

	const defaultIndex = Number((BigInt(String(data.id)) >> 22n) % 6n);
	return `https://cdn.discordapp.com/embed/avatars/${defaultIndex}.png?size=32`;
}

// 1. Skeletts im Discord-Listenstil mit Shimmer-Animation rendern
function renderDiscordSkeletons(container, userIds) {
	container.innerHTML = '';
	userIds.forEach(id => {
		const card = document.createElement('div');
		card.id = `user-card-${id}`;
		card.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: 4px; background: transparent;';
		card.innerHTML = `
			<div class="discord-skeleton" style="width: 28px; height: 28px; border-radius: 50%; flex-shrink: 0;"></div>
			<div class="discord-skeleton" style="flex: 1; height: 11px; border-radius: 3px; width: 60%;"></div>
		`;
		container.appendChild(card);
	});
}

// 2. Echtes Profil im kompakten Discord-Listenstil rendern
// 2. Echtes Profil im kompakten Discord-Listenstil rendern (inkl. Klick-Link zum Discord-Profil)
function renderDiscordCard(data) {
	const card = document.getElementById(`user-card-${data.id}`);
	if (!card) return;

	const avatarUrl = getAvatarUrl(data);
	let displayName = data.global_name || data.username || 'Unbekannt';
	if (data.discriminator && data.discriminator !== '0') {
		displayName = `${data.username}#${data.discriminator}`;
	}

	card.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: 4px; background: transparent; transition: background 0.15s ease; cursor: pointer;';

	card.onmouseenter = () => card.style.background = '#35373c';
	card.onmouseleave = () => card.style.background = 'transparent';

	// Beim Klick das Discord-Profil in einem neuen Tab öffnen
	card.onclick = () => {
		window.open(`https://discord.com/users/${data.id}`, '_blank', 'noopener');
	};

	card.innerHTML = `
		<div style="width: 28px; height: 28px; border-radius: 50%; overflow: hidden; flex-shrink: 0; background: #2b2d31;">
			<img src="${avatarUrl}" alt="Avatar" style="width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 0.3s;" onload="this.style.opacity='1';">
		</div>
		<div style="flex: 1; overflow: hidden;">
			<div style="font-size: 0.82em; color: #dbdee1; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(displayName)}</div>
		</div>
	`;
}

// 3. Kompakten Fehler-Fallback rendern
function renderDiscordErrorCard(userId) {
	const card = document.getElementById(`user-card-${userId}`);
	if (!card) return;

	card.style.cssText = 'display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: 4px; background: rgba(237, 66, 69, 0.1);';
	card.innerHTML = `
		<div style="width: 28px; height: 28px; border-radius: 50%; background: rgba(237, 66, 69, 0.2); flex-shrink: 0; display: flex; align-items: center; justify-content: center; color: #ed4245; font-size: 11px; font-weight: bold;">!</div>
		<div style="flex: 1; overflow: hidden;">
			<div style="font-size: 0.78em; color: #ed4245; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Laden fehlgeschlagen</div>
			<div style="font-size: 0.6em; color: #949ba4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">ID: ${userId}</div>
		</div>
	`;
}

// 4. API-Abruf mit localStorage Caching
async function fetchDiscordProfileFromApi(userId) {
	try {
		const response = await fetch(discordApiBase + encodeURIComponent(userId), {
			method: 'GET',
			headers: { 'Accept': 'application/json' }
		});

		if (!response.ok) throw new Error('API Fehler');

		const data = await response.json();

		const cacheItem = {
			data: data,
			timestamp: Date.now()
		};
		localStorage.setItem(DISCORD_CACHE_PREFIX + userId, JSON.stringify(cacheItem));

		return data;
	} catch (err) {
		console.error(`Fehler bei ID ${userId}:`, err);
		return null;
	}
}

// 5. Concurrency Limiter (parallele Anfragen drosseln)
async function processDiscordConcurrency(items, limit, asyncFn) {
	let index = 0;
	const results = [];

	async function worker() {
		while (index < items.length) {
			const currentIndex = index++;
			results[currentIndex] = await asyncFn(items[currentIndex]);
		}
	}

	const workers = Array(Math.min(limit, items.length)).fill(null).map(() => worker());
	await Promise.all(workers);
	return results;
}

// 6. Liefert die Liste aller angemeldeten User-IDs für ein Event.
function getEventUserIds(eventObj) {
	// 1. Später (wenn die echte API/Datenbank da ist):
	// return eventObj.user_ids || [];

	// 2. Aktuell (während der Testphase):
	return [
		"235473518748368897",
		"944746345581936640",
		"259441809795579904",
		"420003416194940928",
		"424945786435010571",
		"242353324429541376",
		"322649921696038913",
		"433873678065860608",
		"999999999999999999" // Test-ID für Fehlerfall
	];
}

// 7. Haupt-Ladelogik für das Event-Modal (inkl. Scroll-Listener für den Trennstrich ohne Schattierung)
async function loadEventUsers(eventObj) {
	const listContainer = document.getElementById("eventModalUsersList");
	const headerEl = document.getElementById("eventModalUsersHeader");
	if (!listContainer || !headerEl) return;

	// Scroll-Event zur dynamischen Anzeige des Trennstrichs (ohne Schatten)
	listContainer.onscroll = () => {
		if (listContainer.scrollTop > 2) {
			headerEl.style.borderBottom = "1px solid #3f4248";
		} else {
			headerEl.style.borderBottom = "1px solid transparent";
		}
	};

	const userIds = getEventUserIds(eventObj);

	// Skeletts sofort rendern
	renderDiscordSkeletons(listContainer, userIds);

	const idsNeedingFetch = [];

	userIds.forEach(id => {
		const cachedRaw = localStorage.getItem(DISCORD_CACHE_PREFIX + id);

		if (!cachedRaw) {
			idsNeedingFetch.push(id);
			return;
		}

		try {
			const cacheItem = JSON.parse(cachedRaw);
			const isStale = (Date.now() - cacheItem.timestamp) > DISCORD_CACHE_TTL;

			renderDiscordCard(cacheItem.data); // Stale-While-Revalidate

			if (isStale) {
				idsNeedingFetch.push(id);
			}
		} catch (err) {
			idsNeedingFetch.push(id);
		}
	});

	await processDiscordConcurrency(idsNeedingFetch, DISCORD_MAX_CONCURRENT, async (id) => {
		const data = await fetchDiscordProfileFromApi(id);
		if (data) {
			renderDiscordCard(data);
		} else {
			if (!localStorage.getItem(DISCORD_CACHE_PREFIX + id)) {
				renderDiscordErrorCard(id);
			}
		}
	});
}

function formatDiscordText(text) {
	if (!text) return "Keine Beschreibung vorhanden.";

	let lines = text.split(/\r?\n/);
	if (lines.length > 0) {
		const cleanFirstLine = lines[0].replace(/\*\*|\*/g, '').trim();
		if (cleanFirstLine === "Beschreibung:") {
			lines.shift();
			text = lines.join('\n').trim();
		}
	}

	if (!text) return "Keine Beschreibung vorhanden.";

	// Aufzählungszeichen am Zeilenanfang in Punkte umwandeln
	lines = text.split(/\r?\n/).map(line => {
		let trimmed = line.trim();
		if (trimmed.startsWith('-')) {
			let content = trimmed.substring(1).trim();
			return content ? '• ' + content : '•';
		} else if ((trimmed.startsWith('*') || trimmed.startsWith('+')) && trimmed.length > 1 && /\s/.test(trimmed[1])) {
			let content = trimmed.substring(1).trim();
			return content ? '• ' + content : '•';
		}
		return line;
	});

	text = lines.join('\n');

	// URLs vorübergehend schützen
	const urls = [];
	text = text.replace(/(https?:\/\/[^\s]+)/g, (match) => {
		urls.push(match);
		return `@@URL_${urls.length - 1}@@`;
	});

	let escaped = escapeHtml(text);

	// Nur noch Fett und Kursiv beibehalten
	escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
	escaped = escaped.replace(/\*(?!\*)(.+?)\*(?!\*)/g, '<em>$1</em>');
	escaped = escaped.replace(/_(?!_)(.+?)_(?!_)/g, '<em>$1</em>');

	// URLs wiederherstellen und als Link ausgeben
	urls.forEach((url, index) => {
		const escapedUrl = escapeHtml(url);
		const linkHtml = `<a href="${escapedUrl}" target="_blank" rel="noopener" style="color: #5865F2; text-decoration: underline;">${escapedUrl}</a>`;
		escaped = escaped.replace(`@@URL_${index}@@`, linkHtml);
	});

	return escaped;
}

function getDiscordThreadLink(inputUrl) {
	if (!inputUrl) return '';

	const cleanUrl = inputUrl.trim();
	if (!cleanUrl.includes('discord.com/channels/')) return cleanUrl;

	const parts = cleanUrl.split('/').filter(Boolean);
	if (parts.length < 5) return cleanUrl;

	const guildId = parts[3];
	const threadId = parts[parts.length - 1];

	return `https://discord.com/channels/${guildId}/${threadId}`;
}

const FLEET_PLANNER_URL = "https://deltafleet-webapp.web.app/FleetPlanner/";

function buildFleetPlannerUrl(setupId) {
	const url = new URL(FLEET_PLANNER_URL);
	if (setupId) {
		url.searchParams.set("seetup", String(setupId));
	}
	return url.toString();
}

function buildFleetSetupNameFromEvent(eventObj) {
	const baseTitle = (eventObj && eventObj.titel && String(eventObj.titel).trim()) || "Unbenanntes Event";
	if (!eventObj || !eventObj.beginn) return baseTitle;

	const startDate = new Date(eventObj.beginn);
	if (isNaN(startDate.getTime())) return baseTitle;

	const datePart = startDate.toLocaleDateString("de-DE", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric"
	});
	const timePart = startDate.toLocaleTimeString("de-DE", {
		hour: "2-digit",
		minute: "2-digit"
	});

	return `${baseTitle} – ${datePart}, ${timePart} Uhr`;
}

async function createFleetSetupInDatabase(setupName, setAsActive = false) {
	const db = firebase.database();
	const user = firebase.auth().currentUser;

	if (!user) {
		throw new Error("Kein Benutzer angemeldet. Bitte zuerst einloggen.");
	}

	const setupId = crypto.randomUUID();
	const timestamp = new Date().toISOString();
	let creatorName = user.displayName || user.email || "Unbekannt";

	try {
		const nameSnap = await db.ref(`users/${user.uid}/displayName`).once("value");
		creatorName = nameSnap.val() || creatorName;
	} catch (err) {
		console.warn("Anzeigename konnte nicht aus /users/{uid}/displayName geladen werden:", err);
	}

	const newSetup = {
		id: setupId,
		name: setupName,
		createdAt: timestamp,
		updatedAt: timestamp,
		creatorName: creatorName,
		crew: {},
		fleets: {}
	};

	await db.ref(`fleetplanner/setups/${setupId}`).set(newSetup);

	if (!setAsActive) return setupId;

	await db.ref("fleetplanner/activeSetupId").set(setupId);
	return setupId;
}

async function handleCreateAndLinkFleetSetup(btn, eventId, eventObj) {
	if (!eventId || btn.disabled) return;

	const originalText = btn.textContent;
	btn.disabled = true;
	btn.textContent = "Erstelle Aufstellung...";

	try {
		const resolvedEvent = eventObj || currentEventsCache[eventId] || { id: eventId };
		const setupName = buildFleetSetupNameFromEvent(resolvedEvent);
		const setupId = await createFleetSetupInDatabase(setupName, false);

		await fleetSetupOverviewModule.linkSetupToEvent(eventId, setupId);
		await updateFleetSetupButton(eventId, resolvedEvent);
	} catch (err) {
		console.error("Fehler beim Erstellen und Verknüpfen der Flottenaufstellung:", err);
		btn.textContent = originalText;

		if (err && err.code === "PERMISSION_DENIED") {
			alert("Zugriff verweigert (PERMISSION_DENIED). Prüfe deinen Login und deine Gruppenrechte (Admin/Fleet).");
			return;
		}
		if (err && err.message === "SETUP_ALREADY_LINKED_OR_EVENT_BUSY") {
			alert("Für dieses Event existiert bereits eine Verknüpfung oder die Aufstellung ist bereits vergeben.");
			await updateFleetSetupButton(eventId, eventObj);
			return;
		}

		alert(err?.message || "Flottenaufstellung konnte nicht erstellt werden.");
	} finally {
		btn.disabled = false;
	}
}

function truncateWithEllipsis(text, maxLength = 42) {
	const value = String(text ?? "");
	if (value.length <= maxLength) return value;
	if (maxLength <= 3) return value.slice(0, maxLength);
	return value.slice(0, maxLength - 3).trimEnd() + "...";
}

async function updateFleetSetupButton(eventId, eventObj = null) {
	const btn = document.getElementById("fleetSetupBtn");
	const overviewBtn = document.getElementById("fleetSetupOverviewBtn");
	const splitGroup = btn ? btn.closest(".split-btn-group") : null;
	if (!btn) return;

	const canManageFleet = hasFleetOrAdminRole();
	const resolvedEvent = eventObj || (eventId ? currentEventsCache[eventId] : null) || null;
	const linkedSetupId = eventId ? await fleetSetupOverviewModule.getLinkedSetupForEvent(eventId) : null;

	// Standardmäßig zurücksetzen
	btn.classList.add("hidden");
	btn.onmousedown = null;
	btn.onauxclick = null;
	btn.onclick = null;

	if (overviewBtn) {
		overviewBtn.classList.toggle("hidden", !canManageFleet);
	}

	// Benutzer ohne Admin- oder Fleet-Rolle sehen den Split-Rahmen nicht
	// und erhalten den Button nur bei vorhandener Verknüpfung als Einzel-Button.
	if (!canManageFleet) {
		if (splitGroup) {
			splitGroup.classList.add("is-single");
			splitGroup.classList.toggle("hidden", !linkedSetupId);
		}

		if (!linkedSetupId) return;

		const linkedSetupName = await fleetSetupOverviewModule.getLinkedSetupNameForEvent(eventId);
		const setupLabel = linkedSetupName || linkedSetupId;
		const fullLabel = `Flottenaufstellung: ${setupLabel}`;
		const targetUrl = buildFleetPlannerUrl(linkedSetupId);

		btn.textContent = truncateWithEllipsis(fullLabel, 42);
		btn.title = fullLabel;
		btn.classList.remove("hidden");

		btn.onmousedown = (e) => {
			if (e.button !== 1) return;
			e.preventDefault();
		};

		btn.onauxclick = (e) => {
			if (e.button !== 1) return;
			e.preventDefault();
			window.open(targetUrl, "_blank", "noopener");
		};

		btn.onclick = () => {
			window.location.href = targetUrl;
		};
		return;
	}

	// Benutzer mit Admin- oder Fleet-Rolle sehen die volle Split-Button-Gruppe
	if (splitGroup) {
		splitGroup.classList.remove("is-single");
		splitGroup.classList.remove("hidden");
	}

	btn.classList.remove("hidden");
	btn.textContent = "Flottenaufstellung Erstellen";
	btn.title = "Flottenaufstellung erstellen und mit dem Event verknüpfen";
	btn.onclick = () => {
		handleCreateAndLinkFleetSetup(btn, eventId, resolvedEvent);
	};

	if (!eventId || !linkedSetupId) return;

	const linkedSetupName = await fleetSetupOverviewModule.getLinkedSetupNameForEvent(eventId);
	const setupLabel = linkedSetupName || linkedSetupId;
	const fullLabel = `Flottenaufstellung: ${setupLabel}`;
	const targetUrl = buildFleetPlannerUrl(linkedSetupId);

	btn.textContent = truncateWithEllipsis(fullLabel, 42);
	btn.title = fullLabel;

	btn.onmousedown = (e) => {
		if (e.button !== 1) return;
		e.preventDefault();
	};

	btn.onauxclick = (e) => {
		if (e.button !== 1) return;
		e.preventDefault();
		window.open(targetUrl, "_blank", "noopener");
	};

	btn.onclick = () => {
		window.location.href = targetUrl;
	};
}

/**
 * Prüft, ob ein Benutzer für ein spezifisches Event angemeldet ist.
 */
function isUserRegistered(discordUserId, eventObj) {
	const registeredUserIds = getEventUserIds(eventObj);
	return registeredUserIds.includes(discordUserId);
}

function openEventModal(eventObj) {
	const modal = document.getElementById("eventModal");
	const titleEl = document.getElementById("eventModalTitle");
	const dateEl = document.getElementById("eventModalDate");
	const timeEl = document.getElementById("eventModalTime");
	const artEl = document.getElementById("eventModalArt");
	const descEl = document.getElementById("eventModalDescription");
	const usersHeaderEl = document.getElementById("eventModalUsersHeader");
	const discordThreadBtn = document.getElementById("discordThreadBtn");

	if (!modal || !titleEl || !dateEl || !timeEl || !artEl || !descEl || !usersHeaderEl) return;

	currentOpenEventId = eventObj.id;

	// Titel direkt im Header anzeigen
	titleEl.textContent = eventObj.titel || "Unbenanntes Event";

	// Art / Pille mit passendem Design und Rahmen befüllen
	const style = getEventStyle(eventObj);
	const pillClass = style.artName === 'Public' ? 'public' : 'intern';
	artEl.innerHTML = `<span class="event-type-pill ${pillClass}">${escapeHtml(style.artName)}</span>`;

	// Beschreibung mit Discord-Formatierung einfügen
	descEl.innerHTML = formatDiscordText(eventObj.beschreibung);

	// Anzahl der angemeldeten Benutzer im Header setzen
	const anmeldungenCount = eventObj.anmeldungen ?? 0;
	usersHeaderEl.textContent = `ANGEMELDETE BENUTZER (${anmeldungenCount})`;

	// Discord Thread Button Logik
	if (discordThreadBtn) {
		const threadLink = getDiscordThreadLink(eventObj.link);
		if (threadLink) {
			discordThreadBtn.style.opacity = "1";
			discordThreadBtn.style.pointerEvents = "auto";
			discordThreadBtn.onclick = () => {
				window.open(threadLink, '_blank', 'noopener');
			};
		} else {
			discordThreadBtn.style.opacity = "0.5";
			discordThreadBtn.style.pointerEvents = "none";
			discordThreadBtn.onclick = null;
		}
	}

	if (eventObj.beginn) {
		const startDate = new Date(eventObj.beginn);
		const endDate = eventObj.ende ? new Date(eventObj.ende) : null;

		if (!isNaN(startDate)) {
			const startDateKey = getLocalDateString(startDate);
			const endDateKey = endDate && !isNaN(endDate) ? getLocalDateString(endDate) : startDateKey;

			// Intelligente Datumsanzeige (Einzeldatum vs. Datumsbereich)
			if (startDateKey === endDateKey) {
				dateEl.textContent = startDate.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' });
			} else {
				dateEl.textContent = `${startDate.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })} – ${endDate.toLocaleDateString('de-DE', { day: '2-digit', month: 'long', year: 'numeric' })}`;
			}

			// Lokale Uhrzeit formatieren
			const startTimeStr = startDate.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
			if (endDate && !isNaN(endDate)) {
				const endTimeStr = endDate.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
				timeEl.textContent = `${startTimeStr} – ${endTimeStr} Uhr`;
			} else {
				timeEl.textContent = `${startTimeStr} Uhr`;
			}
		} else {
			dateEl.textContent = "-";
			timeEl.textContent = "-";
		}
	} else {
		dateEl.textContent = "-";
		timeEl.textContent = "-";
	}

	// Anmeldungs-Status für den aktuellen Benutzer prüfen und anzeigen
	const statusEl = document.getElementById("eventModalRegistrationStatus");
	if (statusEl) {
		// Beispiel: Deine eigene Discord User ID (zum Testen: nimm eine ID aus getEventUserIds, 
		// dann steht dort "Angemeldet", bei einer unbekannten ID "Nicht angemeldet")
		const userDiscordId = "235473518748368897"; //TODO mit Funktion austauschen die die tasächliche ID von dem eigenen Benutzer zurückgibt.

		if (isUserRegistered(userDiscordId, eventObj)) {
			statusEl.textContent = "Angemeldet";
			statusEl.style.color = "#00c516"; // Grün
		} else {
			statusEl.textContent = "Nicht angemeldet";
			statusEl.style.color = "#a9a9a9"; // Dezentes Grau
		}
	}

	// Benutzer asynchron laden (High-Performance Loader)
	loadEventUsers(eventObj);
	updateFleetSetupButton(eventObj.id, eventObj);

	modal.classList.add("show");

	if (eventObj.id) {
		setEventUrlParam(eventObj.id);
	}
}

/* ===================================================
   Flottenaufstellungen Übersicht & Event-Verknüpfung
   =================================================== */

const fleetSetupOverviewModule = {
	db: null,
	elements: {},
	state: {
		setups: [],
		links: {},
		targetEventId: null,
		linkFilter: "all",
		isMutatingLink: false,
		hasLoadedSetups: false
	},
	linksPath: "events_and_calendar/fleet_setup_links",
	filterLabels: {
		all: "Alle",
		linked: "Verknüpfte",
		unlinked: "Nicht verknüpfte"
	},

	objToArray: function(obj) {
		if (!obj) return [];
		return Object.keys(obj).map(key => ({ id: key, ...obj[key] }));
	},

	formatDate: function(isoString) {
		if (!isoString) return "-";
		const d = new Date(isoString);
		if (isNaN(d.getTime())) return isoString;
		return d.toLocaleDateString("de-DE", {
			day: "2-digit",
			month: "2-digit",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit"
		});
	},

	init: function() {
		if (!firebase.database) return;
		this.db = firebase.database();
		this.cacheElements();
		this.bindEvents();
		this.updateFilterUI();
		this.startListeners();
	},

	cacheElements: function() {
		const el = id => document.getElementById(id);
		this.elements.overviewBtn = el("fleetSetupOverviewBtn");
		this.elements.modal = el("fleetSetupOverviewModal");
		this.elements.closeBtn = el("btnCloseFleetOverviewModal");
		this.elements.listContainer = el("fleetSetupOverviewList");
		this.elements.filterWrapper = el("fleetLinkFilterDropdownWrapper");
		this.elements.filterBtn = el("fleetLinkFilterBtn");
		this.elements.filterValue = el("fleetLinkFilterValue");
		this.elements.filterMenu = el("fleetLinkFilterMenu");
	},

	showFilterMenu: function() {
		if (!this.elements.filterMenu || !this.elements.filterBtn) return;
		this.elements.filterMenu.classList.add("show");
		this.elements.filterMenu.setAttribute("aria-hidden", "false");
		this.elements.filterBtn.setAttribute("aria-expanded", "true");
	},

	hideFilterMenu: function() {
		if (!this.elements.filterMenu || !this.elements.filterBtn) return;
		this.elements.filterMenu.classList.remove("show");
		this.elements.filterMenu.setAttribute("aria-hidden", "true");
		this.elements.filterBtn.setAttribute("aria-expanded", "false");
	},

	updateFilterUI: function() {
		const currentFilter = this.state.linkFilter || "all";
		if (this.elements.filterValue) {
			this.elements.filterValue.textContent = this.filterLabels[currentFilter] || "Alle";
		}

		if (!this.elements.filterMenu) return;
		const options = this.elements.filterMenu.querySelectorAll(".fleet-filter-option");
		options.forEach(opt => {
			const isSelected = opt.dataset.filter === currentFilter;
			opt.classList.toggle("selected", isSelected);
			opt.setAttribute("aria-selected", isSelected ? "true" : "false");
		});
	},

	setLinkFilter: async function(filterValue) {
		if (!["all", "linked", "unlinked"].includes(filterValue)) return;
		this.state.linkFilter = filterValue;
		this.updateFilterUI();
		this.hideFilterMenu();
		await this.renderList();
	},

	// Gibt die verknüpfte setupId für ein Event zurück oder null, falls keine Verknüpfung existiert
	getLinkedSetupForEvent: async function(eventId) {
		if (!eventId) return null;

		let linksObj = this.state.links;
		if ((!linksObj || !Object.keys(linksObj).length) && this.db) {
			const snap = await this.db.ref(this.linksPath).once("value");
			linksObj = snap.val() || {};
		}

		const targetEvId = String(eventId);
		for (const [key, link] of Object.entries(linksObj || {})) {
			if (!link) continue;
			const linkEventId = String(link.eventId ?? key);
			if (linkEventId === targetEvId && link.setupId) {
				return String(link.setupId);
			}
		}

		return null;
	},

	// Prüft, ob das Setup überhaupt mit einem Event verknüpft ist
	isSetupLinkedAnywhere: function(setupId) {
		if (!setupId) return false;
		const targetSetupId = String(setupId);
		const linksObj = this.state.links || {};

		return Object.values(linksObj).some(link => link && String(link.setupId) === targetSetupId);
	},

	// Gibt die eventId zurück, falls das Setup bereits mit einem (anderen) Event verknüpft ist
	getLinkedEventForSetup: function(setupId, ignoreEventId = null) {
		if (!setupId) return null;

		const targetSetupId = String(setupId);
		const ignoredEvId = ignoreEventId ? String(ignoreEventId) : null;
		const linksObj = this.state.links || {};

		for (const [key, link] of Object.entries(linksObj)) {
			if (!link || !link.setupId) continue;
			if (String(link.setupId) !== targetSetupId) continue;

			const linkEventId = String(link.eventId ?? key);
			if (ignoredEvId && linkEventId === ignoredEvId) continue;

			return linkEventId;
		}

		return null;
	},

	// Einzelprüfung: Gibt true zurück, wenn genau dieses Setup mit diesem Event verknüpft ist
	checkFleetSetupEventLink: async function(setupId, eventId) {
		if (!setupId || !eventId) return false;
		const linkedSetupId = await this.getLinkedSetupForEvent(eventId);
		return linkedSetupId === String(setupId);
	},

	// Schreibt eine neue Verknüpfung atomar per Transaktion unter Wahrung der 1-zu-1-Beziehung
	linkSetupToEvent: async function(eventId, setupId) {
		if (!this.db || !eventId || !setupId) return;

		const evIdStr = String(eventId);
		const setIdStr = String(setupId);

		const alreadyLinkedToOtherEvent = Object.entries(this.state.links || {}).some(([key, link]) => {
			if (!link || !link.setupId) return false;
			if (String(link.setupId) !== setIdStr) return false;
			return String(link.eventId ?? key) !== evIdStr;
		});

		if (alreadyLinkedToOtherEvent) {
			throw new Error("SETUP_ALREADY_LINKED_OR_EVENT_BUSY");
		}

		const targetRef = this.db.ref(`${this.linksPath}/${evIdStr}`);
		const payload = {
			eventId: evIdStr,
			setupId: setIdStr
		};

		const result = await targetRef.transaction((currentLink) => {
			if (currentLink) return;
			return payload;
		});

		if (!result.committed) {
			throw new Error("SETUP_ALREADY_LINKED_OR_EVENT_BUSY");
		}
	},

	// Entfernt die bestehende Verknüpfung zwischen Event und Flottenaufstellung
	unlinkSetupFromEvent: async function(eventId, setupId) {
		if (!this.db || !eventId) return;

		const evIdStr = String(eventId);
		const setIdStr = setupId ? String(setupId) : null;
		const linksRef = this.db.ref(this.linksPath);
		const snap = await linksRef.once("value");
		const currentLinks = snap.val() || {};

		for (const [key, link] of Object.entries(currentLinks)) {
			if (!link) continue;
			const linkEventId = String(link.eventId ?? key);
			const linkSetupId = String(link.setupId ?? "");

			if (linkEventId !== evIdStr) continue;
			if (setIdStr && linkSetupId !== setIdStr) continue;

			await linksRef.child(key).remove();
		}
	},

	handleLinkButtonClick: async function(btn) {
		if (this.state.isMutatingLink) return;

		const setupId = btn.dataset.setupId;
		const eventId = btn.dataset.eventId || this.state.targetEventId;
		if (!setupId || !eventId) return;

		this.state.isMutatingLink = true;
		btn.disabled = true;

		try {
			const isLinked = await this.checkFleetSetupEventLink(setupId, eventId);
			if (isLinked) {
				await this.unlinkSetupFromEvent(eventId, setupId);
			} else {
				await this.linkSetupToEvent(eventId, setupId);
			}
		} catch (err) {
			console.error("[FleetLink] Fehler beim Aktualisieren der Event-Verknüpfung:", {
				eventId,
				setupId,
				error: err,
				code: err?.code,
				message: err?.message
			});
			if (err && err.message === "SETUP_ALREADY_LINKED_OR_EVENT_BUSY") {
				alert("Diese Flottenaufstellung ist bereits mit einem anderen Event verknüpft oder das Event besitzt bereits eine Aufstellung.");
				return;
			}
			if (err && err.code === "PERMISSION_DENIED") {
				alert("Verknüpfung abgelehnt: Prüfe deine Berechtigung (Admin/Fleet) oder ob für dieses Event bereits ein Eintrag besteht.");
				return;
			}
			alert("Verknüpfung konnte nicht gespeichert werden.");
		} finally {
			this.state.isMutatingLink = false;
			btn.disabled = false;
		}
	},

	openForCurrentEvent: async function() {
		const modal = this.elements.modal;
		if (!modal) return;

		this.state.targetEventId = currentOpenEventId || null;
		this.hideFilterMenu();
		await this.renderList();
		modal.classList.add("show");
	},

	closeModal: function() {
		if (!this.elements.modal) return;
		this.hideFilterMenu();
		this.elements.modal.classList.remove("show");
		this.state.targetEventId = null;
	},

	bindEvents: function() {
		const {
			overviewBtn,
			modal,
			closeBtn,
			listContainer,
			filterBtn,
			filterMenu,
			filterWrapper
		} = this.elements;

		if (overviewBtn && !overviewBtn._overviewBound) {
			overviewBtn._overviewBound = true;
			overviewBtn.addEventListener("click", (e) => {
				e.stopPropagation();
				this.openForCurrentEvent();
			});
		}

		if (closeBtn && !closeBtn._overviewBound) {
			closeBtn._overviewBound = true;
			closeBtn.addEventListener("click", () => this.closeModal());
		}

		if (filterBtn && filterMenu && !filterBtn._filterBound) {
			filterBtn._filterBound = true;
			filterBtn.addEventListener("click", (e) => {
				e.stopPropagation();
				filterMenu.classList.contains("show") ? this.hideFilterMenu() : this.showFilterMenu();
			});

			filterMenu.addEventListener("click", async (e) => {
				const option = e.target.closest(".fleet-filter-option");
				if (!option) return;
				e.stopPropagation();
				await this.setLinkFilter(option.dataset.filter);
			});
		}

		if (listContainer && !listContainer._linkActionBound) {
			listContainer._linkActionBound = true;
			listContainer.addEventListener("click", async (e) => {
				const btn = e.target.closest(".fleet-setup-link-btn");
				if (!btn) return;
				e.stopPropagation();
				await this.handleLinkButtonClick(btn);
			});
		}

		if (modal && !modal._overviewBound) {
			modal._overviewBound = true;
			let downTarget = null;
			modal.addEventListener("mousedown", (e) => {
				downTarget = e.target;
			});
			modal.addEventListener("click", (e) => {
				if (filterMenu && filterMenu.classList.contains("show") && filterWrapper && !filterWrapper.contains(e.target)) {
					this.hideFilterMenu();
				}
				if (e.target !== modal || downTarget !== modal) return;
				this.closeModal();
			});
		}

		if (!document._fleetOverviewEscBound) {
			document._fleetOverviewEscBound = true;
			document.addEventListener("keydown", (e) => {
				if (e.key !== "Escape") return;
				if (filterMenu && filterMenu.classList.contains("show")) {
					this.hideFilterMenu();
					return;
				}
				if (!modal || !modal.classList.contains("show")) return;
				this.closeModal();
			});
		}
	},

	cleanupOrphanedLinks: async function() {
		if (!this.db || !this.state.hasLoadedSetups) return;

		const validSetupIds = new Set(this.state.setups.map(setup => String(setup.id)));
		const linksEntries = Object.entries(this.state.links || {});

		for (const [key, link] of linksEntries) {
			if (!link || !link.setupId) continue;

			const setupIdStr = String(link.setupId);
			if (validSetupIds.has(setupIdStr)) continue;

			const eventIdStr = String(link.eventId ?? key);
			await this.unlinkSetupFromEvent(eventIdStr, setupIdStr);
		}
	},

	startListeners: function() {
		if (!this.db) return;

		const setupsRef = this.db.ref("fleetplanner/setups");
		setupsRef.on("value", async (snap) => {
			this.state.setups = this.objToArray(snap.val());
			this.state.hasLoadedSetups = true;

			await this.cleanupOrphanedLinks();

			if (currentOpenEventId) {
				await updateFleetSetupButton(currentOpenEventId);
			}
			if (!this.elements.modal || !this.elements.modal.classList.contains("show")) return;
			await this.renderList();
		}, (err) => {
			console.error("Fehler beim Laden der Flottenaufstellungen:", err);
			if (!this.elements.listContainer) return;
			this.elements.listContainer.innerHTML = `<div class="fleet-overview-empty">Flottenaufstellungen konnten nicht geladen werden.</div>`;
		});

		const linksRef = this.db.ref(this.linksPath);
		linksRef.on("value", async (snap) => {
			this.state.links = snap.val() || {};

			await this.cleanupOrphanedLinks();

			if (currentOpenEventId) {
				await updateFleetSetupButton(currentOpenEventId);
			}
			if (!this.elements.modal || !this.elements.modal.classList.contains("show")) return;
			await this.renderList();
		}, (err) => {
			console.error("Fehler beim Laden der Event-Flottenverknüpfungen:", err);
		});
	},

	renderList: async function() {
		const container = this.elements.listContainer;
		if (!container) return;

		if (!this.state.setups.length) {
			container.innerHTML = `<div class="fleet-overview-empty">Keine Flottenaufstellungen vorhanden.</div>`;
			return;
		}

		const targetEventId = this.state.targetEventId;
		const linkedSetupId = targetEventId
			? await this.getLinkedSetupForEvent(targetEventId)
			: null;
		const hasEventLink = Boolean(linkedSetupId);
		const currentFilter = this.state.linkFilter || "all";

		const filteredSetups = this.state.setups.filter(setup => {
			const isLinkedAnywhere = this.isSetupLinkedAnywhere(setup.id);
			if (currentFilter === "linked") return isLinkedAnywhere;
			if (currentFilter === "unlinked") return !isLinkedAnywhere;
			return true;
		});

		if (!filteredSetups.length) {
			const emptyText = currentFilter === "linked"
				? "Keine verknüpften Flottenaufstellungen vorhanden."
				: "Keine nicht verknüpften Flottenaufstellungen vorhanden.";
			container.innerHTML = `<div class="fleet-overview-empty">${emptyText}</div>`;
			return;
		}

		container.innerHTML = "";

		for (const setup of filteredSetups) {
			const name = setup.name && String(setup.name).trim() ? setup.name : "<kein Name>";
			const creator = setup.creatorName || "Unbekannt";
			const created = this.formatDate(setup.createdAt);
			const updated = this.formatDate(setup.updatedAt);

			const isLinkedToCurrentEvent = hasEventLink && setup.id === linkedSetupId;
			const linkedOtherEventId = this.getLinkedEventForSetup(setup.id, targetEventId);
			const isLinkedToOtherEvent = Boolean(linkedOtherEventId);

			const entry = document.createElement("div");
			entry.className = "fleet-setup-entry";
			entry.dataset.setupId = setup.id;
			if (targetEventId) {
				entry.dataset.eventId = targetEventId;
			}

			const linkedEventId = this.getLinkedEventForSetup(setup.id);
			let linkBadgeHtml = "";

			if (linkedEventId) {
				if (targetEventId && String(linkedEventId) === String(targetEventId)) {
					linkBadgeHtml = `<span class="fleet-setup-event-link">Verknüpft mit: Diesem Event</span>`;
				} else {
					const linkedEvent = currentEventsCache[linkedEventId];
					const eventName = linkedEvent && linkedEvent.titel
						? linkedEvent.titel
						: "Unbenanntes Event";
					linkBadgeHtml = `<span class="fleet-setup-event-link">Verknüpft mit: ${escapeHtml(eventName)} (ID: ${escapeHtml(String(linkedEventId))})</span>`;
				}
			}

			const info = document.createElement("div");
			info.className = "fleet-setup-info";
			info.innerHTML = `
				<div class="fleet-setup-title-row">
					<span class="fleet-setup-name">${escapeHtml(name)}</span>
					${linkBadgeHtml}
				</div>
				<div class="fleet-setup-details">Ersteller: ${escapeHtml(creator)} | Erstellt: ${escapeHtml(created)} | Aktualisiert: ${escapeHtml(updated)}</div>
			`;

			entry.appendChild(info);

			if (isLinkedToCurrentEvent) {
				const unlinkBtn = document.createElement("button");
				unlinkBtn.type = "button";
				unlinkBtn.className = "fleet-setup-link-btn is-unlinked";
				unlinkBtn.title = "Verknüpfung mit Event lösen";
				unlinkBtn.setAttribute("aria-label", "Verknüpfung mit Event lösen");
				unlinkBtn.dataset.setupId = setup.id;
				if (targetEventId) unlinkBtn.dataset.eventId = targetEventId;
				unlinkBtn.innerHTML = `<span class="material-icons-outlined">link_off</span>`;
				entry.appendChild(unlinkBtn);
				container.appendChild(entry);
				continue;
			}

			if (isLinkedToOtherEvent) {
				container.appendChild(entry);
				continue;
			}

			const isBlockedByCurrentEventLink = hasEventLink && !isLinkedToCurrentEvent;

			const linkBtn = document.createElement("button");
			linkBtn.type = "button";
			linkBtn.className = isBlockedByCurrentEventLink
				? "fleet-setup-link-btn is-disabled"
				: "fleet-setup-link-btn";
			linkBtn.disabled = isBlockedByCurrentEventLink;
			linkBtn.title = isBlockedByCurrentEventLink
				? "Event ist bereits verknüpft (zuerst aktuelle Verknüpfung lösen)"
				: "Mit Event verknüpfen";
			linkBtn.setAttribute(
				"aria-label",
				isBlockedByCurrentEventLink
					? "Event ist bereits verknüpft"
					: "Mit Event verknüpfen"
			);
			linkBtn.dataset.setupId = setup.id;
			if (targetEventId) linkBtn.dataset.eventId = targetEventId;
			linkBtn.innerHTML = `<span class="material-icons-outlined">link</span>`;
			entry.appendChild(linkBtn);
			container.appendChild(entry);
		}
	},
	
	// Liefert den Namen der verknüpften Flottenaufstellung für ein Event oder null
	getLinkedSetupNameForEvent: async function(eventId) {
		if (!eventId) return null;

		const linkedSetupId = await this.getLinkedSetupForEvent(eventId);
		if (!linkedSetupId) return null;

		const setup = this.state.setups.find(item => String(item.id) === String(linkedSetupId));
		if (!setup) return null;

		if (setup.name && String(setup.name).trim()) {
			return String(setup.name).trim();
		}

		return "<kein Name>";
	}
};

function handleAuth(user) {
	if (!user && window.location.protocol === "file:") {
		if (confirm("Möchtest du dich jetzt über die local-auth.js anmelden?")) {
			const script = document.createElement('script');
			script.src = '../local-auth.js';
			document.head.appendChild(script);
		}
		return;
	}

	const redirectUrl = `https://deltafleet-webapp.web.app/?redirect=${encodeURIComponent(window.location.href)}`;

	if (!user) {
		window.location.href = redirectUrl;
		return;
	}

	const userRef = firebase.database().ref("users/" + user.uid);

	userRef.once("value").then(snap => {
		const userData = snap.exists() ? snap.val() : {};
		
		currentUserGroups = userData.groups || {};

		if (!userData.displayName || userData.displayName.trim() === "") {
			window.location.href = redirectUrl;
			return;
		}

		const updateData = {
			loginname: user.displayName || user.email || "-",
			createdAt: user.metadata?.creationTime || "-",
			lastLogin: user.metadata?.lastSignInTime || "-"
		};

		if (!userData.groups) {
			updateData.groups = { User: true };
		}

		userRef.update(updateData).catch(err => console.error("Datenbank-Update fehlgeschlagen:", err));

		const isAdmin = userData.groups && userData.groups.Admin === true;
		if (isAdmin) {
			const apiKeyBtn = document.getElementById("apiKeyBtn");
			if (apiKeyBtn) {
				apiKeyBtn.classList.remove("hidden");
			}
		}

		initPresence(user, userData);
		initEventSync();
		initEventsList();
		initCalendar();
		initDayEventsPopup();
		initPanelToggle();
		initLeftPanelScroll();
		initEventFilters();
		initArtFilterToggle();
		initFilterPanel();
		initApiKeyModal();
		initEventModal();
		initHeaderEventStatusBar();
		initSharedEventFromUrl();
		fleetSetupOverviewModule.init();
		console.log("auth initialized");

	}).catch(err => console.error("Datenbank-Abruf fehlgeschlagen:", err));
}

firebase.auth().onAuthStateChanged(handleAuth);

(function initLogout() {
	const logoutBtn = document.getElementById("logoutBtn");
	const logoutModal = document.getElementById("logoutModal");
	const confirmBtn = document.getElementById("confirmLogoutBtn");
	const cancelBtn = document.getElementById("cancelLogoutBtn");

	if (!logoutBtn || !logoutModal || !confirmBtn || !cancelBtn) return;

	function closeModal() {
		logoutModal.classList.add("hidden");
	}

	logoutBtn.addEventListener("click", () => {
		logoutModal.classList.remove("hidden");
	});

	cancelBtn.addEventListener("click", closeModal);

	let logoutDownTarget = null;
	logoutModal.addEventListener("mousedown", (e) => {
		logoutDownTarget = e.target;
	});

	logoutModal.addEventListener("click", (e) => {
		if (e.target !== logoutModal || logoutDownTarget !== logoutModal) return;
		closeModal();
	});

	confirmBtn.addEventListener("click", () => {
		const currentUser = firebase.auth().currentUser;
		if (currentUser && firebase.database) {
			firebase.database().ref("events_and_calendar/presence/" + currentUser.uid).remove().catch(() => {});
		}
		firebase.auth().signOut().catch(error => console.error("Logout fehlgeschlagen:", error));
		closeModal();
	});
})();

function initFilterPanel() {
	const btn = document.getElementById("filterBtn");
	const panel = document.getElementById("filterPanel");
	const iconEl = document.getElementById("filterToggleIcon");
	if (!btn || !panel) return;

	let isOpen = getLocalStorage("filter_panel_open") === "true";

	const closedIconSvg = `<svg width="16" height="14" viewBox="0 0 16 14" fill="none"><rect x="1" y="1" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.8"/><line x1="10.5" y1="2.5" x2="10.5" y2="11.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.8 1.6" opacity="0.55"/></svg>`;
	const openIconSvg = `<svg width="16" height="14" viewBox="0 0 16 14" fill="none"><rect x="1" y="1" width="14" height="12" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 2.5H13.2C13.3657 2.5 13.5 2.63431 13.5 2.8V11.2C13.5 11.3657 13.3657 11.5 13.2 11.5H10.5V2.5Z" fill="currentColor"/></svg>`;

	function updateUI() {
		panel.classList.toggle("hidden", !isOpen);
		btn.classList.toggle("is-active", isOpen);
		btn.setAttribute("aria-expanded", String(isOpen));
		btn.title = isOpen ? "Filter-Panel ausblenden" : "Filter-Panel anzeigen";

		if (!iconEl) return;
		iconEl.innerHTML = isOpen ? openIconSvg : closedIconSvg;
	}

	updateUI();

	if (btn._listenerAttached) return;
	btn._listenerAttached = true;

	btn.addEventListener("click", () => {
		isOpen = !isOpen;
		setLocalStorage("filter_panel_open", String(isOpen));
		updateUI();
		window.dispatchEvent(new Event("resize"));
	});
}

const PRE_EVENT_WINDOW_MS = 10 * 60 * 60 * 1000;
const FALLBACK_EVENT_DURATION_MS = 60 * 60 * 1000;
let headerEventStatusTimer = null;
let activeHeaderEventId = null;

function formatDurationHms(ms) {
	const safeMs = Math.max(0, Math.floor(ms));
	const totalSeconds = Math.floor(safeMs / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;

	return [hours, minutes, seconds]
		.map(part => String(part).padStart(2, "0"))
		.join(":");
}

function getEventTimeBounds(eventObj) {
	if (!eventObj || !eventObj.beginn) return null;

	const startMs = new Date(eventObj.beginn).getTime();
	if (isNaN(startMs)) return null;

	const rawEndMs = eventObj.ende ? new Date(eventObj.ende).getTime() : NaN;
	const hasValidEnd = !isNaN(rawEndMs) && rawEndMs > startMs;
	const endMs = hasValidEnd ? rawEndMs : startMs + FALLBACK_EVENT_DURATION_MS;

	return { startMs, endMs, hasValidEnd };
}

function compareEventsByPriority(a, b) {
	const countA = Number(a.event.anmeldungen ?? 0);
	const countB = Number(b.event.anmeldungen ?? 0);
	if (countB !== countA) return countB - countA;

	const titleA = String(a.event.titel || "").toLowerCase();
	const titleB = String(b.event.titel || "").toLowerCase();
	if (titleA !== titleB) return titleA.localeCompare(titleB, "de");

	return String(a.event.id || "").localeCompare(String(b.event.id || ""));
}

function selectHeaderFeaturedEvent(eventsCache, nowMs = Date.now()) {
	const liveCandidates = [];
	const upcomingCandidates = [];

	for (const event of Object.values(eventsCache || {})) {
		const bounds = getEventTimeBounds(event);
		if (!bounds) continue;

		const { startMs, endMs, hasValidEnd } = bounds;
		if (nowMs >= endMs) continue;

		if (nowMs >= startMs) {
			liveCandidates.push({ mode: "live", event, startMs, endMs, hasValidEnd });
			continue;
		}

		if (startMs - nowMs <= PRE_EVENT_WINDOW_MS) {
			upcomingCandidates.push({ mode: "upcoming", event, startMs, endMs, hasValidEnd });
		}
	}

	if (liveCandidates.length > 0) {
		liveCandidates.sort(compareEventsByPriority);
		return liveCandidates[0];
	}

	if (upcomingCandidates.length === 0) return null;

	upcomingCandidates.sort((a, b) => {
		if (a.startMs !== b.startMs) return a.startMs - b.startMs;
		return compareEventsByPriority(a, b);
	});

	return upcomingCandidates[0];
}

function updateHeaderEventStatusBar() {
	const barEl = document.getElementById("headerEventStatusBar");
	const liveBadgeEl = document.getElementById("headerLiveBadge");
	const linkBtnEl = document.getElementById("headerEventLinkBtn");
	const titleEl = document.getElementById("headerEventTitle");
	const countdownGroupEl = document.getElementById("headerCountdownGroup");
	const countdownValEl = document.getElementById("headerCountdownValue");
	const startTimeValEl = document.getElementById("headerStartTimeValue");
	const liveGroupEl = document.getElementById("headerLiveProgressGroup");
	const remainingValEl = document.getElementById("headerLiveRemainingValue");
	const progressTrackEl = barEl ? barEl.querySelector(".header-progress-track") : null;
	const progressFillEl = document.getElementById("headerLiveProgressFill");

	if (!barEl || !linkBtnEl || !titleEl) return;

	const nowMs = Date.now();
	/*const testDays = 0; //DEBUG
	const testHours = -1; //DEBUG
	const testMinutes = 0; //DEBUG
	const dayMs = 24 * 60 * 60 * 1000; //DEBUG
	const nowMs = Date.now() + testDays * dayMs + (testHours * 60 + testMinutes) * 60 * 1000; //DEBUG
	console.log(`[DEBUG Time] ${new Date(nowMs).toLocaleString("de-DE")}`); //DEBUG*/
	
	const selection = selectHeaderFeaturedEvent(currentEventsCache, nowMs);

	if (!selection) {
		activeHeaderEventId = null;
		barEl.classList.add("hidden");
		return;
	}

	const { mode, event, startMs, endMs, hasValidEnd } = selection;
	activeHeaderEventId = event.id;

	barEl.classList.remove("hidden");
	titleEl.textContent = event.titel || "Unbenanntes Event";

	if (mode === "upcoming") {
		if (liveBadgeEl) liveBadgeEl.classList.add("hidden");
		if (liveGroupEl) liveGroupEl.classList.add("hidden");
		if (countdownGroupEl) countdownGroupEl.classList.remove("hidden");

		if (countdownValEl) {
			countdownValEl.textContent = formatDurationHms(startMs - nowMs);
		}
		if (startTimeValEl) {
			startTimeValEl.textContent = formatTime(event.beginn);
		}
		return;
	}

	if (countdownGroupEl) countdownGroupEl.classList.add("hidden");
	if (liveBadgeEl) liveBadgeEl.classList.remove("hidden");
	if (liveGroupEl) liveGroupEl.classList.remove("hidden");

	if (remainingValEl) {
		remainingValEl.textContent = formatDurationHms(endMs - nowMs);
	}

	const totalDuration = Math.max(1, endMs - startMs);
	const rawProgress = ((nowMs - startMs) / totalDuration) * 100;
	const progressPct = hasValidEnd ? Math.min(100, Math.max(0, rawProgress)) : 100;

	if (progressFillEl) {
		progressFillEl.style.width = `${progressPct.toFixed(2)}%`;
	}
	if (progressTrackEl) {
		progressTrackEl.setAttribute("aria-valuenow", String(Math.round(progressPct)));
	}
}

function initHeaderEventStatusBar() {
	const linkBtnEl = document.getElementById("headerEventLinkBtn");
	if (linkBtnEl && !linkBtnEl._listenerAttached) {
		linkBtnEl._listenerAttached = true;
		linkBtnEl.addEventListener("click", () => {
			if (!activeHeaderEventId) return;
			const targetEvent = currentEventsCache[activeHeaderEventId];
			if (!targetEvent) return;
			closeDayEventsPopup();
			focusCalendarOnEvent(targetEvent);
			openEventModal(targetEvent);
		});
	}

	updateHeaderEventStatusBar();

	if (headerEventStatusTimer) return;
	headerEventStatusTimer = setInterval(updateHeaderEventStatusBar, 1000);
}

/* ===================================================================
   Header: Position der Event-Status-Bar
   1. Event-Name in der Mitte des Browserfensters
   2. Bei Kollision links: rechts neben .header-left-controls stehen bleiben
   3. Reicht der Platz bis .top-buttons nicht: ausblenden
   =================================================================== */
(function initHeaderStatusBarLayout() {
	const GAP = 16; // Mindestabstand zu den Nachbarbereichen
	const wrapper = document.querySelector(".header-wrapper");
	const left = document.querySelector(".header-left-controls");
	const right = document.querySelector(".top-buttons");
	const bar = document.getElementById("headerEventStatusBar");
	const link = document.getElementById("headerEventLinkBtn");
	const progress = document.getElementById("headerLiveProgressGroup");
	let frame = 0;

	// Positioniert die Leiste und meldet, ob sie zwischen die Nachbarbereiche passt
	function placeBar() {
		const minLeft = left.getBoundingClientRect().right + GAP;
		const maxRight = right.getBoundingClientRect().left - GAP;

		// Fortschrittsbalken: 22 % der Fensterbreite (max. 400px), schrumpft bis zur Breite von "Ende in 00:00:00"
		if (!progress.classList.contains("hidden")) {
			const rest = bar.offsetWidth - progress.offsetWidth;
			const wanted = Math.min(400, window.innerWidth * 0.22);
			const minWidth = Math.ceil(progress.querySelector(".header-live-remaining").getBoundingClientRect().width);
			const width = Math.max(minWidth, Math.floor(Math.min(wanted, maxRight - minLeft - rest)));
			progress.style.width = width + "px";
		}

		const centerX = document.documentElement.clientWidth / 2;
		const linkCenter = link.offsetLeft + link.offsetWidth / 2;
		const x = Math.max(centerX - linkCenter, minLeft);

		const origin = wrapper.getBoundingClientRect().left + wrapper.clientLeft;
		bar.style.left = (x - origin) + "px";
		return x + bar.offsetWidth <= maxRight;
	}

	// true, wenn die linken Buttons und .top-buttons nicht mehr nebeneinander passen
	function isHeaderCrowded() {
		const rightRect = right.getBoundingClientRect();
		const contentRight = wrapper.getBoundingClientRect().right
			- wrapper.clientLeft - parseFloat(getComputedStyle(wrapper).paddingRight);
		return rightRect.left - left.getBoundingClientRect().right < GAP
			|| rightRect.right > contentRight + 1;
	}

	function layoutHeaderStatusBar() {
		frame = 0;
		// Immer mit Beschriftung beginnen, damit sie beim Vergrößern zurückkommt
		left.classList.remove("compact");

		let fits = false;
		if (!bar.classList.contains("hidden")) {
			fits = placeBar();
			if (!fits) {
				// Erst nur Icons anzeigen und erneut versuchen
				left.classList.add("compact");
				fits = placeBar();
				if (!fits) left.classList.remove("compact");
			}
			bar.classList.toggle("no-space", !fits);
		}

		// Auch ohne Leiste: nur Icons, wenn es für die Buttons selbst zu eng wird
		if (!fits && isHeaderCrowded()) left.classList.add("compact");
	}

	function scheduleLayout() {
		if (!frame) frame = requestAnimationFrame(layoutHeaderStatusBar);
	}

	// Reagiert auf Fenstergröße, Rollenwechsel (API-Key), Event-Wechsel, LIVE, Fonts usw.
	const observer = new ResizeObserver(scheduleLayout);
	[wrapper, left, right, bar, link].forEach(el => observer.observe(el));
})();
