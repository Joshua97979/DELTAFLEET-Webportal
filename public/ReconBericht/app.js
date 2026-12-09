/* Firebase Config */
const firebaseConfig = {
	apiKey: "AIzaSyA7fTPgT8yupaI9vTXUGtVmFa2B8c63rgY",
	authDomain: "deltafleet-webapp.firebaseapp.com",
	databaseURL: "https://deltafleet-webapp-default-rtdb.europe-west1.firebasedatabase.app",
	projectId: "deltafleet-webapp",
	storageBucket: "deltafleet-webapp.firebasestorage.app",
	messagingSenderId: "814587365525",
	appId: "1:814587365525:web:8448e3db68b821be2db39c"
};

// Initialisierung
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// State Tracker für aktiven Fokus
let activeInputId = null; 
let pendingFocusId = null;

// View State (Lokal)
let currentViewMode = localStorage.getItem('sc_tracker_view_mode') || 'grouped'; 
let currentCardWidth = parseInt(localStorage.getItem("reconReportCardWidth") || "500", 10);

let showStatusOverview = localStorage.getItem('sc_tracker_show_status_overview') !== 'false';

/* --- HELPER --- */
function getDisplayTime(isoString) {
	if (!isoString) return "";
	
	const d = new Date(isoString);
	const now = new Date();
	const diffMs = now.getTime() - d.getTime();
	const hours24 = 24 * 60 * 60 * 1000;

	if (diffMs >= hours24) return formatDate(isoString);
	if (diffMs < 0) return "00:00:00";

	const totalSeconds = Math.floor(diffMs / 1000);
	const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
	const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
	const s = String(totalSeconds % 60).padStart(2, '0');

	return `${h}:${m}:${s}`;
}

// Globaler Timer, der alle sichtbaren Timestamps jede Sekunde aktualisiert
setInterval(() => {
	document.querySelectorAll('.timestamp[data-iso-time]').forEach(el => {
		el.textContent = getDisplayTime(el.dataset.isoTime);
	});
}, 1000);

function objToArray(o) {
	if (!o) return [];
	return Object.keys(o).map(k => ({ id: k, ...o[k] }));
}

function formatDate(isoString) {
	if(!isoString) return "";
	const d = new Date(isoString);
	const time = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
	const date = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
	return `${time},  ${date}`;
}

// Normalisiert Text für Suche (entfernt Akzente, lowercase)
function normalizeText(s) {
	if(!s) return '';
	try {
		return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
	} catch(e) {
		return s.toLowerCase();
	}
}

// HTML Escape
function escapeHtml(s) {
	return s.replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c] || c)); 
}

// RSI Orga Fetcher Helper
async function fetchOrga(name) {
	// FIX: Mindestlänge 3 Zeichen
	if (!name || name.length < 3) return "";
	
	try {
		const proxyUrl = 'https://api.allorigins.win/get?url=';
		const targetUrl = encodeURIComponent(`https://robertsspaceindustries.com/en/citizens/${name}`);
		
		const response = await fetch(proxyUrl + targetUrl);
		if (!response.ok) return "";

		const data = await response.json(); 
		const parser = new DOMParser();
		const doc = parser.parseFromString(data.contents, 'text/html');

		const mainOrg = doc.querySelector('div.main-org.right-col.visibility-V');
		if (!mainOrg) return "";

		const inner = mainOrg.querySelector('div.inner.clearfix');
		if (!inner) return "";

		const info = inner.querySelector('div.info');
		if (!info) return "";

		const entry = info.querySelector('p.entry a.value');
		return entry ? entry.textContent.trim() : "";

	} catch (err) {
		return "";
	}
}

const app = {
	defaultLists: {
		planets: ["MicroTech", "Hurston", "ArcCorp", "Crusader", "Pyro I", "Pyro II", "Pyro III", "Pyro IV", "Pyro V", "Pyro VI", "Daymar", "Yela", "Cellin", "Lyria", "Wala", "Seraphim Station"],
		ships: ["100i","125a","135c","300i","315p","325a","350r","400i","600i","600i Explorer","600i Touring","85X","890 Jump",
				"A1 Spirit","A2 Hercules","Alpha Wolf L-22","Apollo","Ares","Ares Inferno","Ares Ion","Arrow","ATLS","Aurora","Aurora CL","Aurora ES","Aurora LN","Aurora LX","Aurora MK II","Aurora MR","Avenger","Avenger Stalker","Avenger Titan","Avenger Warlock",
				"Ballista","Banu Defender","Basher","Blade","Buccaneer","C1 Spirit","C2 Hercules","C8 Pisces","C8R Pisces Rescue","C8X Pisces Expedition","Carrack","Caterpillar","Centurion","Clipper","Constellation","Constellation Andromeda",
				"Constellation Aquila","Constellation Mk IV","Constellation Mk IV Andromeda","Constellation Mk IV Aquila","Constellation Mk IV Phoenix","Constellation Mk IV Taurus","Constellation Mk V Centaurus","Constellation Phoenix","Constellation Taurus","Corsair","Crucible","Cutlass","Cutlass Black","Cutlass Blue","Cutlass Red","Cutlass Steel","Cyclone","Dragonfly","Eclipse","F7","F7 MK I","F7 MK II","F7A",
				"F7A Hornet MK I","F7A Hornet MK II","F7C","F7C Hornet MK I","F7C Hornet MK II","F8","F8C","Freelancer","Freelancer DUR","Freelancer MAX","Freelancer MIS","Fury","Fury LX","Fury MX","Galaxy","Gladiator","Gladius","Greycat MDC","Hammerhead",
				"Hawk","Herald","Hercules","Hornet","Hornet F7A","Hornet F7A MK I","Hornet F7A MK II","Hornet F7C","Hornet F7C MK I","Hornet F7C MK II","Hornet F7C-M Super Hornet","Hornet F7C-M Super Hornet MK I",
				"Hornet F7C-M Super Hornet MK II","Hornet F7C-R Tracker","Hornet F7C-R Tracker MK I","Hornet F7C-R Tracker MK II","Hornet F7C-S Ghost","Hornet F7C-S Ghost MK I","Hornet F7C-S Ghost MK II",
				"Hornet MK I","Hornet MK II","Hull","Hull A","Hull B","Hull C","Hull D","Hull E","Hurricane","Idris","Idris-M","Idris-P","Inferno","Ion","Ironclad","Javelin","Khartu-Al","Kraken","Kraken Privateer","L-21 Wolf","L-22 Alpha Wolf","Liberator","Lightning F8C","Lynx","M50","M80","Mantis",
				"Merchantman","Mercury Star Runner (MSR)","MOLE","MPUV","MPUV Cargo","MPUV Personnel","MPUV Tractor","Mule","Mustang","Mustang Alpha","Mustang Beta","Mustang Delta","Mustang Gamma","Mustang Omega","Nomad","Nova Tank",
				"Nox","Odin","P-52 Merlin","P-72 Archimedes","Perseus","Pioneer","Pisces","Pisces Expedition","Pisces Rescue","Pitbull","Polaris","Prospector","Prowler","Prowler Utility","PTV","RAFT","Railen","Ranger","Ranger CV","Ranger RC","Ranger TR","Razor","Razor EX","Razor LX","Reclaimer",
				"Redeemer","Reliant","Reliant kore","Reliant Mako","Reliant Sen","Reliant Tana","Retaliator","ROC","ROC-DS","Sabre","Sabre Firebird","Sabre Peregrine","Sabre Raven","Salvation","San’tok.yāi",
				"Scorpius","Scorpius Antares","Scythe","Shiv","Shiv (Schiff)","Skylark","Spartan","Spirit A1","SRV (Standard Recovery Vehicle)","Stalker","Starfarer","Starfarer Gemini","Starlancer","Starlancer BLD","Starlancer MAX","Storm","Storm AA","Syulen","Talon","Talon Shrike","Terrapin","Terrapin Medic","Titan",
				"Ursa","Valkyrie","Vanguard","Vanguard Harbinger","Vanguard Hoplite","Vanguard Sentinel","Vanguard Warden","Vulcan","Vulture","Warlock","Wolf L-21","X1","Zeus Mk II","Zeus Mk II CL","Zeus Mk II ES","Zeus Mk II MR"],
		status: [
			{ name: "Friendly", color: "#00c516" },
			{ name: "Neutral", color: "#BFE1F6" },
			{ name: "Hostile", color: "#e02e2a" },
			{ name: "Active", color: "#FFA509" },
			{ name: "Inactive", color: "#5A3286" },
			{ name: "Gone", color: "#753800" },
			{ name: "Unbekannt", color: "#3a3a3a" }
		]
	},

	fieldLabels: {
		ship: "Schiff", status: "Status", pilot: "Pilot", orga: "Organisation",
		comment: "Kommentar", name: "Location", planet: "Planet"
	},

	data: { locations: [] }, 
	lists: {},
	
	getStatusColor: function(statusName) {
		if (!this.lists || !this.lists.status) return "#3a3a3a";
		
		const statusObj = this.lists.status.find(s => {
			if (typeof s === 'string') return s === statusName;
			return s.name === statusName;
		});
		
		if (!statusObj) return "#3a3a3a";
		return statusObj.color || "#3a3a3a";
	},

	init: function() {
		this.bindStaticEvents();
		this.updateViewUI();
		this.applyCardWidth(currentCardWidth);
		this.initResizeObserver();

		db.ref("reconBericht").on("value", snap => {
			const val = snap.val() || {};
			this.lists = val.lists || {}; // Kein automatischer Default-Fallback mehr
			
			const rawLocations = val.data?.locations || {};
			this.data.locations = objToArray(rawLocations).map(loc => {
				loc.sightings = objToArray(loc.sightings || {});
				return loc;
			});

			this.populateFilterDropdowns();
			this.updateStatusOverview();

			if (!activeInputId) {
				this.render();
				this.renderListManager();
			}
		}, error => {
			console.error("Firebase Read Error:", error);
		});
	},

	bindStaticEvents: function() {
		document.getElementById('btnAddLocation').onclick = () => this.addLocation();
		document.getElementById('btnManageLists').onclick = () => this.openListManager();
		document.getElementById('btnViewGrouped').onclick = () => this.setViewMode('grouped');
		document.getElementById('btnViewFlat').onclick = () => this.setViewMode('flat');
		document.getElementById('filterPlanet').onchange = () => this.render();
		document.getElementById('filterStatus').onchange = () => this.render();
		document.getElementById('sortOrder').onchange = () => this.render();
		document.getElementById('btnCloseListManager').onclick = () => this.closeListManager();
		document.getElementById('btnCloseListManagerBottom').onclick = () => this.closeListManager();
		document.getElementById('btnCloseHistory').onclick = () => this.closeHistory();
		document.getElementById('btnCloseHistoryBottom').onclick = () => this.closeHistory();
		document.getElementById('exportBtn').onclick = () => this.exportData();
		document.getElementById('importBtn').onclick = () => document.getElementById('importFile').click();
		document.getElementById('importFile').onchange = (e) => this.importData(e.target);
		document.getElementById('btnFilterSort').onclick = () => document.getElementById('filterSortModal').style.display = 'flex';
		document.getElementById('btnCloseFilterSort').onclick = () => document.getElementById('filterSortModal').style.display = 'none';
		document.getElementById('btnCloseFilterSortBottom').onclick = () => document.getElementById('filterSortModal').style.display = 'none';
	
		// Background-Click-Handling für listManagerModal mit Mousedown-Prüfung
		const listManagerModal = document.getElementById('listManagerModal');
		if (listManagerModal) {
			let listManagerDownTarget = null;
			listManagerModal.addEventListener('mousedown', (e) => {
				listManagerDownTarget = e.target;
			});
			listManagerModal.addEventListener('click', (e) => {
				if (e.target !== listManagerModal || listManagerDownTarget !== listManagerModal) return;
				this.closeListManager();
			});
		}

		// Background-Click-Handling für filterSortModal mit Mousedown-Prüfung
		const filterSortModal = document.getElementById('filterSortModal');
		if (filterSortModal) {
			let filterSortDownTarget = null;
			filterSortModal.addEventListener('mousedown', (e) => {
				filterSortDownTarget = e.target;
			});
			filterSortModal.addEventListener('click', (e) => {
				if (e.target !== filterSortModal || filterSortDownTarget !== filterSortModal) return;
				filterSortModal.style.display = 'none';
			});
		}
		
		// Background-Click-Handling für historyModal mit Mousedown-Prüfung
		const historyModal = document.getElementById('historyModal');
		if (historyModal) {
			let historyDownTarget = null;
			historyModal.addEventListener('mousedown', (e) => {
				historyDownTarget = e.target;
			});
			historyModal.addEventListener('click', (e) => {
				if (e.target !== historyModal || historyDownTarget !== historyModal) return;
				this.closeHistory();
			});
		}

		window.addEventListener('keydown', (e) => {
			if (!e.ctrlKey && !e.metaKey) return;

			// Hotkey: STRG + S (Location hinzufügen)
			if (e.key.toLowerCase() === 's') {
				e.preventDefault();
				this.addLocation();
				return;
			}

			// Hotkey: STRG + Q (Durch Felder springen)
			if (e.key.toLowerCase() !== 'q') return;
			
			e.preventDefault();

			const selector = currentViewMode === 'grouped' 
				? 'input[id$="_name"], input[id$="_ship"]' 
				: 'input[id$="_ship"]';

			const elements = Array.from(document.querySelectorAll(selector));
			if (elements.length === 0) return;

			const activeId = document.activeElement ? document.activeElement.id : null;
			const currentIndex = elements.findIndex(el => el.id === activeId);

			let nextIndex = currentIndex + 1;
			if (nextIndex >= elements.length) nextIndex = 0;

			const targetEl = elements[nextIndex];

			// Blur-Event temporär blockieren, damit kein automatisches render() dazfunkt
			this._ignoreBlur = true;
			activeInputId = targetEl.id;

			targetEl.focus();
			if (typeof targetEl.select === 'function') targetEl.select();

			setTimeout(() => {
				this._ignoreBlur = false;
			}, 150);
		});
		
		const statusCheckbox = document.getElementById('showStatusOverview');
		if (statusCheckbox) {
			statusCheckbox.checked = showStatusOverview;
			statusCheckbox.onchange = (e) => {
				showStatusOverview = e.target.checked;
				localStorage.setItem('sc_tracker_show_status_overview', showStatusOverview);
				this.updateStatusOverviewVisibility();
			};
		}
		this.updateStatusOverviewVisibility();
	},
	
	updateStatusOverviewVisibility: function() {
		const container = document.querySelector('.status-overview-container');
		if (!container) return;
		container.style.display = showStatusOverview ? '' : 'none';
	},

	setViewMode: function(mode) {
		currentViewMode = mode;
		localStorage.setItem('sc_tracker_view_mode', mode);
		this.updateViewUI();
		this.render();
	},

	updateViewUI: function() {
		const container = document.querySelector('.view-toggle-container');
		const btnGrouped = document.getElementById('btnViewGrouped');
		const btnFlat = document.getElementById('btnViewFlat');
		const addLocBtn = document.getElementById('btnAddLocation');

		if(container) container.dataset.mode = currentViewMode;

		document.body.classList.remove('mode-flat', 'mode-grouped');
		if (currentViewMode === 'flat') {
			document.body.classList.add('mode-flat');
			btnGrouped.classList.remove('active');
			btnFlat.classList.add('active');
			addLocBtn.innerHTML = '<span class="material-icons-outlined">visibility</span><span>+ Sichtung</span>';
		} else {
			document.body.classList.add('mode-grouped');
			btnGrouped.classList.add('active');
			btnFlat.classList.remove('active');
			addLocBtn.innerHTML = '<span class="material-icons-outlined">visibility</span><span>+ Location</span>';
		}
	},

	applyCardWidth: function(width) {
		currentCardWidth = width;
		document.documentElement.style.setProperty('--card-width', width + 'px');
		localStorage.setItem("reconReportCardWidth", width);
	},
	
	initResizeObserver: function () {
		const container = document.getElementById('reportContainer');
		if (!container) return;

		const observer = new ResizeObserver(entries => {
			const entry = entries[0];
			const maxWidth = Math.floor(entry.contentRect.width);

			if (currentCardWidth > maxWidth) {
				this.applyCardWidth(maxWidth);
			}
		});

		observer.observe(container);
	},

	addLocation: function() {
		const newId = crypto.randomUUID();
		const newLoc = {
			id: newId,
			name: "Neue Location",
			planet: "", 
			createdAt: new Date().toISOString(),
			updatedAt: new Date().toISOString()
		};

		if (currentViewMode === 'flat') { 
			const sId = crypto.randomUUID();
			pendingFocusId = sId + "_ship";
			const sighting = {
				id: sId, ship: "", pilot: "", status: "", comment: "", orga: "",
				timestamp: new Date().toISOString()
			};
			db.ref(`reconBericht/data/locations/${newId}`).set(newLoc).then(() => {
				db.ref(`reconBericht/data/locations/${newId}/sightings/${sId}`).set(sighting);
			});
		} else {
			pendingFocusId = newId + "_name";
			db.ref(`reconBericht/data/locations/${newId}`).set(newLoc);
		}
	},

	removeLocation: function(id) {
		const loc = this.data.locations.find(l => l.id === id);
		if(!loc) return;
		
		if (loc.sightings && loc.sightings.length > 0) {
			// Modal für den Sonderfall (Sichtungen vorhanden) öffnen
			window.openDeleteLocationModal(id);
		} else {
			// Ohne Sichtungen direkt löschen
			db.ref(`reconBericht/data/locations/${id}`).set(null);
		}
	},

	updateLocationField: function(id, field, value) {
		if ((field === 'name' || field === 'planet') && (value.length > 100 || /<|>/.test(value))) {
			this.render();
			return;
		}
		db.ref(`reconBericht/data/locations/${id}`).update({
			[field]: value,
			updatedAt: new Date().toISOString()
		});
	},

	addSighting: function(locId) {
		const sId = crypto.randomUUID();
		pendingFocusId = sId + "_ship";
		const sighting = {
			id: sId, ship: "", pilot: "", status: "", comment: "", orga: "",
			timestamp: new Date().toISOString()
		};
		db.ref(`reconBericht/data/locations/${locId}/sightings/${sId}`).set(sighting);
		db.ref(`reconBericht/data/locations/${locId}`).update({ updatedAt: new Date().toISOString() });
	},

	removeSighting: function(locId, sightingId) {
		const loc = this.data.locations.find(l => l.id === locId);
		db.ref(`reconBericht/data/locations/${locId}/sightings/${sightingId}`).set(null).then(() => {
			if (currentViewMode === 'flat' && loc.sightings.length <= 1) {
				db.ref(`reconBericht/data/locations/${locId}`).set(null);
			} else {
				db.ref(`reconBericht/data/locations/${locId}`).update({ updatedAt: new Date().toISOString() });
			}
		});
	},

	updateSightingField: function(locId, sightingId, field, value) {
		const loc = this.data.locations.find(l => l.id === locId);
		if(!loc) return;
		const sighting = loc.sightings.find(s => s.id === sightingId);
		if(!sighting) return;
		
		if (sighting[field] !== value) {
			const histEntry = {
				timestamp: new Date().toISOString(),
				field: field,
				oldVal: sighting[field] || "",
				newVal: value,
				changedBy: app.currentUserDisplayName || "Unbekannt"
			};

			db.ref(`reconBericht/data/locations/${locId}/sightings/${sightingId}`).update({
				[field]: value,
				timestamp: new Date().toISOString()
			});

			db.ref(`reconBericht/data/locations/${locId}/sightings/${sightingId}/history`).push().set(histEntry);
			db.ref(`reconBericht/data/locations/${locId}`).update({ updatedAt: new Date().toISOString() });
			
			if (field === 'status') {
				const newColor = this.getStatusColor(value);
				const entryDiv = document.querySelector(`.sighting-entry[data-sighting-id="${sightingId}"]`);
				if (!entryDiv) return;
				
				entryDiv.style.borderLeftColor = newColor;
			}
		}
	},

	handleLocationMove: function(sightingId, oldLocId, newName, newPlanet) {
		newName = newName.trim();
		if (newName.length > 100 || /<|>/.test(newName) || (newPlanet && (newPlanet.length > 100 || /<|>/.test(newPlanet)))) {
			alert("Der Location- oder Planetname enthält ungültige Zeichen (< oder >) oder überschreitet 100 Zeichen.");
			this.render();
			return;
		}

		const oldLoc = this.data.locations.find(l => l.id === oldLocId);
		if (!oldLoc) return;
		if (oldLoc.name === newName && oldLoc.planet === newPlanet) return;

		const sightingToMove = oldLoc.sightings.find(s => s.id === sightingId);
		if (!sightingToMove) return;

		const nowIso = sightingToMove.timestamp; 
		const oldIso = new Date().toISOString(); 

		oldLoc.sightings = oldLoc.sightings.filter(s => s.id !== sightingId);
		oldLoc.updatedAt = oldIso;

		let targetLoc = this.data.locations.find(l => 
			l.name.toLowerCase() === newName.toLowerCase() && l.planet === newPlanet
		);

		if (oldLoc.sightings.length === 0 && targetLoc && targetLoc.id !== oldLoc.id) {
			this.data.locations = this.data.locations.filter(l => l.id !== oldLocId);
			targetLoc.sightings.push(sightingToMove);
			targetLoc.updatedAt = nowIso;

			db.ref(`reconBericht/data/locations/${targetLoc.id}/sightings/${sightingId}`).set(sightingToMove);
			db.ref(`reconBericht/data/locations/${targetLoc.id}`).update({ updatedAt: nowIso });
			db.ref(`reconBericht/data/locations/${oldLocId}`).set(null);
			return;
		}

		if (oldLoc.sightings.length === 0 && !targetLoc) {
			oldLoc.name = newName;
			oldLoc.planet = newPlanet;
			oldLoc.updatedAt = nowIso;
			oldLoc.sightings.push(sightingToMove);

			db.ref(`reconBericht/data/locations/${oldLocId}`).update({
				name: newName, planet: newPlanet,
				updatedAt: nowIso
			});
			return;
		}

		let targetId = targetLoc ? targetLoc.id : crypto.randomUUID();
		
		if (!targetLoc) {
			targetLoc = {
				id: targetId,
				name: newName,
				planet: newPlanet,
				createdAt: nowIso,
				updatedAt: nowIso,
				sightings: [sightingToMove]
			};
			this.data.locations.push(targetLoc);

			db.ref(`reconBericht/data/locations/${targetId}`).set({
				id: targetId, name: newName, planet: newPlanet,
				createdAt: nowIso, updatedAt: nowIso
			});
		} else {
			targetLoc.sightings.push(sightingToMove);
			targetLoc.updatedAt = nowIso;
			db.ref(`reconBericht/data/locations/${targetId}`).update({ updatedAt: nowIso });
		}

		db.ref(`reconBericht/data/locations/${targetId}/sightings/${sightingId}`).set(sightingToMove);
		db.ref(`reconBericht/data/locations/${oldLocId}/sightings/${sightingId}`).set(null);
		db.ref(`reconBericht/data/locations/${oldLocId}`).update({ updatedAt: oldIso }); 
	},

	getFilteredLocations: function() {
		const filterPlanet = document.getElementById('filterPlanet').value;
		const filterStatus = document.getElementById('filterStatus').value;
		const sortOrder = document.getElementById('sortOrder').value;
		
		let result = [...this.data.locations];
		
		if (filterPlanet !== 'all') {
			result = result.filter(l => l.planet === filterPlanet);
		}
		
		if (filterStatus !== 'all') {
			result = result.filter(l => l.sightings.some(s => s.status === filterStatus));
		}

		// Sortierung einfrieren, wenn ein Fokus ansteht oder gerade aktiv ist
		if ((pendingFocusId || activeInputId) && this._cachedLocOrder) {
			result.sort((a, b) => {
				const idxA = this._cachedLocOrder.indexOf(a.id);
				const idxB = this._cachedLocOrder.indexOf(b.id);
				
				if (idxA === -1) return -1; // Neue Location temporär oben anpinnen
				if (idxB === -1) return 1;
				
				return idxA - idxB;
			});
			return result;
		}

		// Reguläre Sortierung
		result.sort((a, b) => {
			const getLatestTime = (loc) => {
				const locTime = new Date(loc.updatedAt).getTime();
				
				if (!loc.sightings || loc.sightings.length === 0) return locTime;
				
				const times = loc.sightings.map(s => new Date(s.timestamp).getTime());
				return Math.max(locTime, ...times);
			};

			if (sortOrder === 'timeDesc') return getLatestTime(b) - getLatestTime(a);
			if (sortOrder === 'timeAsc') return getLatestTime(a) - getLatestTime(b);
			if (sortOrder === 'planet') return (a.planet || "zzz").localeCompare(b.planet || "zzz");
			if (sortOrder === 'name') return (a.name || "zzz").localeCompare(b.name || "zzz");
			
			return 0;
		});
		
		// Reihenfolge für das nächste Einfrieren zwischenspeichern
		this._cachedLocOrder = result.map(l => l.id);
		
		return result;
	},

	updateStatusOverview: function() {
		const container = document.querySelector('.status-overview-container');
		if (!container) return;

		const getStatusOrder = (statusName) => {
			if (!this.lists.status) return 999;
			const idx = this.lists.status.findIndex(s => (typeof s === 'string' ? s : s.name) === statusName);
			if (idx === -1) return 999;
			return idx;
		};

		container.innerHTML = "";
		let isFirstRendered = true;

		for (const loc of this.data.locations) {
			if (!loc.sightings || loc.sightings.length === 0) continue;

			const locSightings = loc.sightings.map(s => ({
				...s,
				_locName: loc.name,
				_locPlanet: loc.planet
			}));

			if (locSightings.length === 0) continue;

			locSightings.sort((a, b) => {
				return getStatusOrder(a.status || "Unbekannt") - getStatusOrder(b.status || "Unbekannt");
			});

			if (!isFirstRendered) {
				const divider = document.createElement('div');
				divider.className = 'status-divider';
				container.appendChild(divider);
			}

			const groupContainer = document.createElement('div');
			groupContainer.className = 'location-group';

			const title = document.createElement('div');
			title.className = 'status-location-title';
			title.textContent = loc.name;
			groupContainer.appendChild(title);

			const squaresContainer = document.createElement('div');
			squaresContainer.className = 'squares-container';

			for (const sighting of locSightings) {
				const displayStatus = sighting.status || "Unbekannt";
				
				const square = document.createElement('div');
				square.className = `status-square`;
				square.style.backgroundColor = this.getStatusColor(displayStatus);
				
				square.onclick = () => {
					const targetEntry = document.querySelector(`.sighting-entry[data-sighting-id="${sighting.id}"]`);
					if (!targetEntry) return;
					
					targetEntry.scrollIntoView({ behavior: 'smooth', block: 'center' });
					targetEntry.classList.remove('highlight-pulse');
					void targetEntry.offsetWidth; 
					targetEntry.classList.add('highlight-pulse');

					if (targetEntry._pulseTimer) clearTimeout(targetEntry._pulseTimer);

					targetEntry._pulseTimer = setTimeout(() => {
						targetEntry.classList.remove('highlight-pulse');
						delete targetEntry._pulseTimer;
					}, 2000);
				};

				square.onmouseenter = (e) => {
					const tt = document.getElementById('sighting-tooltip');
					if (!tt) return;
					
					document.getElementById('tt-ship').textContent = sighting.ship || '-';
					document.getElementById('tt-pilot').textContent = sighting.pilot || 'Unbekannt';
					document.getElementById('tt-orga').textContent = sighting.orga ? `[${sighting.orga}]` : '';
					document.getElementById('tt-location').textContent = sighting._locName || '-';
					document.getElementById('tt-planet').textContent = sighting._locPlanet || '-';
					document.getElementById('tt-comment').textContent = sighting.comment || '-';
					
					const ttTimestamp = document.getElementById('tt-timestamp');
					if (ttTimestamp) ttTimestamp.textContent = formatDate(sighting.timestamp) || '-';
					
					const ttStatus = document.getElementById('tt-status');
					if (ttStatus) ttStatus.textContent = displayStatus || '-';

					tt.classList.remove('hidden');
					tt.style.left = (e.clientX + 15) + 'px';
					tt.style.top = (e.clientY + 15) + 'px';
				};

				square.onmousemove = (e) => {
					const tt = document.getElementById('sighting-tooltip');
					if (!tt) return;
					if (tt.classList.contains('hidden')) return;
					
					tt.style.left = (e.clientX + 15) + 'px';
					tt.style.top = (e.clientY + 15) + 'px';
				};

				square.onmouseleave = () => {
					const tt = document.getElementById('sighting-tooltip');
					if (!tt) return;
					tt.classList.add('hidden');
				};

				squaresContainer.appendChild(square);
			}
			
			groupContainer.appendChild(squaresContainer);
			container.appendChild(groupContainer);
			
			isFirstRendered = false;
		}
	},
	
	handleBlur: function(e) {
		if (this._ignoreBlur) return;
		
		setTimeout(() => {
			if (this._ignoreBlur) return;
			const active = document.activeElement;
			
			if (!active || active.tagName !== 'INPUT') {
				activeInputId = null;
				this.render();
				return;
			}

			const oldContainer = e.target.closest('.sighting-entry') || e.target.closest('.location-header');
			const newContainer = active.closest('.sighting-entry') || active.closest('.location-header');

			if (oldContainer === newContainer) return;

			activeInputId = null;
			this.render();
		}, 50);
	},

	render: function() {
		const container = document.getElementById('reportContainer');
		if (!container) return;
		
		container.innerHTML = "";
		if (currentViewMode === 'flat') {
			this.renderFlatMode(container);
		} else {
			this.renderGroupedMode(container);
		}

		const hasSightings = this.data.locations.some(loc => loc.sightings && loc.sightings.length > 0);
		const hasLocations = this.data.locations.length > 0;
		
		const exportBtn = document.getElementById('exportBtn');
		const resetBtn = document.getElementById('resetBtn');
		if (exportBtn) exportBtn.style.display = hasSightings ? '' : 'none';
		if (resetBtn) resetBtn.style.display = hasSightings ? '' : 'none';

		const mainHeader = document.getElementById('mainHeader');
		if (mainHeader) mainHeader.style.display = hasLocations ? '' : 'none';

		if (!pendingFocusId) return;

		setTimeout(() => {
			const el = document.getElementById(pendingFocusId);
			
			if (!el) {
				pendingFocusId = null;
				return;
			}

			el.focus();
			if (typeof el.select === 'function') el.select();
			
			pendingFocusId = null;
		}, 50);
	},

	createCombobox: function(labelTxt, dataList, val, placeholder, focusId, onCommit) {
		const group = document.createElement('div'); 
		group.className = "field-group";
		
		const lbl = document.createElement('label'); 
		lbl.textContent = labelTxt;
		group.appendChild(lbl);

		const comboDiv = document.createElement('div');
		comboDiv.className = 'combobox';
		
		const inp = document.createElement('input');
		inp.type = 'text';
		inp.value = val || '';
		inp.placeholder = placeholder || `${labelTxt} wählen...`;
		inp.setAttribute('autocomplete', 'off');
		if (focusId) inp.id = focusId;

		inp.onfocus = () => activeInputId = focusId;
		inp.addEventListener('blur', (e) => this.handleBlur(e));

		const listDiv = document.createElement('div');
		listDiv.className = 'suggestions';
		listDiv.hidden = true;

		comboDiv.appendChild(inp);
		comboDiv.appendChild(listDiv);
		group.appendChild(comboDiv);

		const normalizedList = (dataList || []).map(item => {
			if (typeof item === 'string') return item;
			return item.name;
		});

		this.setupAutocomplete(inp, listDiv, normalizedList, onCommit);

		return group;
	},

	renderGroupedMode: function(container) {
		const locations = this.getFilteredLocations();
		const filterStatus = document.getElementById('filterStatus').value;

		if(locations.length === 0) {
			container.innerHTML = '<div class="empty-state">Bitte Sichtung anlegen</div>';
			container.style.height = '100%';
			return;
		}
		container.style.height = '';

		locations.forEach(loc => {
			const card = document.createElement('div');
			card.className = "location-card";
			
			card.addEventListener('dragover', (e) => {
				e.preventDefault(); // Zwingend nötig für das Drop-Event
				e.dataTransfer.dropEffect = 'move';
			});
			
			card.addEventListener('drop', (e) => {
				e.preventDefault();
				
				const dragDataStr = e.dataTransfer.getData('text/plain');
				if (!dragDataStr) return;

				const data = JSON.parse(dragDataStr);
				if (!data.sightingId || !data.oldLocId) return;
				if (data.oldLocId === loc.id) return; // Abbruch, wenn in die gleiche Location gedroppt wird

				this.handleLocationMove(data.sightingId, data.oldLocId, loc.name, loc.planet);
			});
			
			const handle = document.createElement('div');
			handle.className = "resize-handle";
			this.setupResizeHandler(card, handle);
			card.appendChild(handle);

			const contentDiv = document.createElement('div');
			const header = document.createElement('div');
			header.className = "location-header";

			const nameGroup = document.createElement('div');
			nameGroup.className = "field-group";
			const labelName = document.createElement('label'); labelName.textContent = "Location Name";
			const inputName = document.createElement('input'); 
			inputName.type = "text"; inputName.value = loc.name;
			inputName.placeholder = "Location...";
			inputName.id = loc.id + "_name";
			inputName.onfocus = () => activeInputId = loc.id + "_name";
			inputName.onblur = (e) => this.handleBlur(e);
			inputName.oninput = (e) => this.updateLocationField(loc.id, 'name', e.target.value);
			nameGroup.appendChild(labelName); nameGroup.appendChild(inputName);

			const planetGroup = this.createCombobox(
				"Planet", 
				this.lists.planets, 
				loc.planet, 
				"Planet wählen...", 
				loc.id + "_planet",
				(newVal) => this.updateLocationField(loc.id, 'planet', newVal)
			);

			const planetInput = planetGroup.querySelector('input');
			if (planetInput) {
				planetInput.addEventListener('keydown', (e) => {
					if (e.key !== 'Tab') return;
					if (e.shiftKey) return;
					if (loc.sightings && loc.sightings.length > 0) return;

					this.addSighting(loc.id);
				});
			}

			const headerAddSBtn = document.createElement('button');
			headerAddSBtn.className = "header-add-sighting-btn";
			headerAddSBtn.textContent = "+ Sichtung";
			headerAddSBtn.tabIndex = -1;
			headerAddSBtn.onclick = () => this.addSighting(loc.id);

			const delBtn = document.createElement('button');
			delBtn.className = "delete-btn"; 
			delBtn.title = "Location löschen";
			delBtn.tabIndex = -1;
			delBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
			delBtn.onclick = () => this.removeLocation(loc.id);

			header.appendChild(nameGroup);
			header.appendChild(planetGroup);
			header.appendChild(headerAddSBtn);
			header.appendChild(delBtn);
			contentDiv.appendChild(header);

			const btnWrapper = document.createElement('div');
			btnWrapper.className = "add-sighting-btn-wrapper";
			const addSBtn = document.createElement('button');
			addSBtn.className = "add-sighting-btn";
			addSBtn.textContent = "+ Sichtung";
			addSBtn.onclick = () => this.addSighting(loc.id);
			btnWrapper.appendChild(addSBtn);
			contentDiv.appendChild(btnWrapper);

			const sContainer = document.createElement('div');
			sContainer.className = "sightings-container";
			const sortedSightings = [...loc.sightings].sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
			sortedSightings.forEach(s => {
				if (filterStatus !== 'all' && s.status !== filterStatus) return;
				sContainer.appendChild(this.createSightingElement(s, loc, false));
			});
			contentDiv.appendChild(sContainer);
			card.appendChild(contentDiv);
			container.appendChild(card);
		});
	},

	renderFlatMode: function(container) {
		const filterPlanet = document.getElementById('filterPlanet').value;
		const filterStatus = document.getElementById('filterStatus').value;
		const sortOrder = document.getElementById('sortOrder').value;

		let allSightings = [];
		this.data.locations.forEach(loc => {
			loc.sightings.forEach(s => {
				allSightings.push({ ...s, _parentId: loc.id, _parentName: loc.name, _parentPlanet: loc.planet });
			});
		});

		allSightings = allSightings.filter(s => {
			if (filterPlanet !== 'all' && s._parentPlanet !== filterPlanet) return false;
			if (filterStatus !== 'all' && s.status !== filterStatus) return false;
			return true;
		});

		// Sortierung im Flat-Modus einfrieren, solange ein Input aktiv ist oder ein Fokus ansteht
		if ((pendingFocusId || activeInputId) && this._cachedFlatOrder) {
			allSightings.sort((a, b) => {
				const idxA = this._cachedFlatOrder.indexOf(a.id);
				const idxB = this._cachedFlatOrder.indexOf(b.id);
				
				if (idxA === -1) return -1;
				if (idxB === -1) return 1;
				
				return idxA - idxB;
			});
		} else {
			allSightings.sort((a, b) => {
				if (sortOrder === 'timeDesc') return new Date(b.timestamp) - new Date(a.timestamp);
				if (sortOrder === 'timeAsc') return new Date(a.timestamp) - new Date(b.timestamp);
				if (sortOrder === 'planet') return (a._parentPlanet || "zzz").localeCompare(b._parentPlanet || "zzz");
				if (sortOrder === 'name') return (a._parentName || "zzz").localeCompare(b._parentName || "zzz");
				return 0;
			});
			// Reihenfolge für das nächste Einfrieren zwischenspeichern
			this._cachedFlatOrder = allSightings.map(s => s.id);
		}

		if (allSightings.length === 0) {
			container.innerHTML = '<div class="empty-state">Bitte Sichtung anlegen</div>';
			container.style.height = '100%';
			return;
		}
		container.style.height = '';

		allSightings.forEach(flatS => {
			const card = document.createElement('div');
			card.className = "location-card";
			const handle = document.createElement('div');
			handle.className = "resize-handle";
			this.setupResizeHandler(card, handle);
			card.appendChild(handle);
			const parentObj = { id: flatS._parentId, name: flatS._parentName, planet: flatS._parentPlanet };
			const sEl = this.createSightingElement(flatS, parentObj, true);
			sEl.style.marginBottom = "0";
			card.appendChild(sEl);
			container.appendChild(card);
		});
	},

	setupAutocomplete: function(input, listContainer, dataList, onCommit) {
		let matches = [];
		let focusedIndex = -1;

		const closeList = () => {
			matches = [];
			focusedIndex = -1;
			listContainer.hidden = true;
		};

		const renderList = () => {
			listContainer.innerHTML = '';
			if(matches.length === 0){
				listContainer.hidden = true;
				return;
			}
			listContainer.hidden = false;
			
			const q = input.value.trim();
			const nQ = normalizeText(q);

			matches.forEach((m, idx) => {
				const div = document.createElement('div');
				div.className = 'suggestion';
				div.setAttribute('aria-selected', (idx === focusedIndex).toString());
				
				const raw = m;
				if(q){
					const nRaw = normalizeText(raw);
					const start = nRaw.indexOf(nQ);
					if(start >= 0) {
						const before = raw.slice(0, start);
						const match = raw.slice(start, start + q.length);
						const after = raw.slice(start + q.length);
						div.innerHTML = `${escapeHtml(before)}<mark>${escapeHtml(match)}</mark>${escapeHtml(after)}`;
					} else {
						div.textContent = raw;
					}
				} else {
					div.textContent = raw;
				}

				div.addEventListener('mousedown', (e) => {
					e.preventDefault(); 
					input.value = m;
					closeList();
					onCommit(m);
				});
				
				div.addEventListener('mousemove', () => {
					focusedIndex = idx;
					Array.from(listContainer.children).forEach((c, i) => c.setAttribute('aria-selected', (i===focusedIndex).toString()));
				});

				listContainer.appendChild(div);
			});
			
			if(focusedIndex >= 0 && listContainer.children[focusedIndex]) {
				listContainer.children[focusedIndex].scrollIntoView({block:'nearest'});
			}
		};

		const updateMatches = () => {
			const q = input.value.trim();
			const nQ = normalizeText(q);
			
			if(!nQ) {
				matches = dataList.slice(0, 50);
			} else {
				matches = dataList.filter(o => normalizeText(o).includes(nQ));
			}

			matches.sort((a,b) => {
				const na = normalizeText(a);
				const nb = normalizeText(b);
				const aStarts = na.startsWith(nQ) ? 0 : 1;
				const bStarts = nb.startsWith(nQ) ? 0 : 1;
				if(aStarts !== bStarts) return aStarts - bStarts;
				return na.localeCompare(nb);
			});

			if(matches.length > 200) matches = matches.slice(0, 200);
			focusedIndex = matches.length ? 0 : -1;
			renderList();
		};

		input.addEventListener('input', () => {
			updateMatches();
		});

		input.addEventListener('focus', () => {
			updateMatches();
		});

		input.addEventListener('blur', () => {
			onCommit(input.value);
			setTimeout(closeList, 150);
		});

		input.addEventListener('keydown', (ev) => {
			if(listContainer.hidden) {
				if(ev.key === 'ArrowDown') { updateMatches(); ev.preventDefault(); }
				return;
			}
			if(ev.key === 'ArrowDown') {
				focusedIndex = Math.min(matches.length - 1, focusedIndex + 1);
				renderList();
				ev.preventDefault();
			} else if(ev.key === 'ArrowUp') {
				focusedIndex = Math.max(0, focusedIndex - 1);
				renderList();
				ev.preventDefault();
			} else if(ev.key === 'Enter') {
				if(focusedIndex >= 0 && matches[focusedIndex]) {
					input.value = matches[focusedIndex];
					onCommit(input.value);
					closeList();
				} else {
					onCommit(input.value);
					closeList();
				}
				ev.preventDefault();
			} else if(ev.key === 'Tab') {
				if(focusedIndex >= 0 && matches.length > 0) {
					input.value = matches[focusedIndex];
					onCommit(input.value);
					closeList();
				}
			} else if(ev.key === 'Escape') {
				closeList();
				ev.preventDefault();
			}
		});
	},

	createSightingElement: function(s, loc, isFlatMode) {
		const sDiv = document.createElement('div');
		sDiv.className = "sighting-entry";
		sDiv.setAttribute('data-sighting-id', s.id);

		sDiv.style.borderLeftColor = this.getStatusColor(s.status);

		const meta = document.createElement('div');
		meta.className = "sighting-meta";
		const ts = document.createElement('span');
		ts.className = "timestamp";
		ts.dataset.isoTime = s.timestamp;
		ts.textContent = getDisplayTime(s.timestamp);
		ts.onclick = () => this.openHistory(loc.id, s.id);
		
		const delBtn = document.createElement('button');
		delBtn.className = "delete-btn"; 
		delBtn.title = "Sichtung löschen";
		delBtn.tabIndex = -1;
		delBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
		delBtn.onclick = () => this.removeSighting(loc.id, s.id);
		
		meta.appendChild(ts); meta.appendChild(delBtn);
		sDiv.appendChild(meta);

		const grid = document.createElement('div');
		grid.className = "sighting-grid" + (isFlatMode ? " flat" : "");

		grid.appendChild(this.createCombobox("Schiff", this.lists.ships, s.ship, "Schiff wählen...", s.id + "_ship", (val) => this.updateSightingField(loc.id, s.id, "ship", val)));
		
		grid.appendChild(this.createCombobox("Status", this.lists.status, s.status, "Status wählen...", s.id + "_status", (val) => this.updateSightingField(loc.id, s.id, "status", val)));
		
		const createInput = (labelTxt, val, fieldName, placeholder, isPilot) => {
			const group = document.createElement('div'); group.className = "field-group";
			
			let orgaLbl = null;
			if (isPilot) {
				const labelContainer = document.createElement('div');
				labelContainer.className = "pilot-top-container";

				const lbl = document.createElement('label');
				lbl.textContent = labelTxt;

				orgaLbl = document.createElement('label');
				orgaLbl.className = "orga";
				orgaLbl.textContent = s.orga || "";

				labelContainer.appendChild(lbl);
				labelContainer.appendChild(orgaLbl);
				group.appendChild(labelContainer);
			} else {
				const lbl = document.createElement('label'); 
				lbl.textContent = labelTxt;
				group.appendChild(lbl);
			}
			
			let inp = document.createElement('input');
			inp.type = "text"; inp.value = val || ""; inp.placeholder = placeholder || "";
			
			if (isPilot) {
				let debounceTimer;
				
				if (val && val.length >= 3 && !s.orga) {
					fetchOrga(val).then(o => {
						if (orgaLbl) orgaLbl.textContent = o;
						if (o) this.updateSightingField(loc.id, s.id, 'orga', o);
					});
				}

				inp.addEventListener('input', () => {
					clearTimeout(debounceTimer);
					
					if (!inp.value.trim()) {
						if (orgaLbl) orgaLbl.textContent = "";
						this.updateSightingField(loc.id, s.id, 'orga', "");
						return;
					}

					debounceTimer = setTimeout(async () => {
						const orgaName = await fetchOrga(inp.value.trim());
						if (orgaLbl) orgaLbl.textContent = orgaName;
						this.updateSightingField(loc.id, s.id, 'orga', orgaName);
					}, 800);
				});
			}

			inp.onfocus = () => activeInputId = s.id + "_" + fieldName;
			inp.onblur = (e) => this.handleBlur(e);
			inp.onchange = (e) => this.updateSightingField(loc.id, s.id, fieldName, e.target.value);

			if (isPilot) {
				const wrap = document.createElement('div'); wrap.className = "input-with-button";
				const btn = document.createElement('button'); btn.type="button"; btn.className="pilot-btn"; btn.textContent="@"; btn.tabIndex = -1;
				btn.onclick = () => {
					const name = inp.value.trim();
					if(!name) return alert('Bitte Pilotenname eingeben.');
					window.open(`https://robertsspaceindustries.com/citizens/${encodeURIComponent(name)}`, '_blank');
				};
				wrap.appendChild(inp); wrap.appendChild(btn);
				group.appendChild(wrap);
			} else {
				group.appendChild(inp);
			}
			return group;
		};

		grid.appendChild(createInput("Pilot", s.pilot, "pilot", "Unknown", true));
		grid.appendChild(createInput("Kommentar", s.comment, "comment", "..."));

		if (isFlatMode) {
			const locGroup = document.createElement('div'); locGroup.className="field-group";
			const locLbl = document.createElement('label'); locLbl.textContent = "Location";
			const locInp = document.createElement('input'); locInp.type="text";
			locInp.value = loc.name;
			locInp.placeholder = "Location...";
			locInp.id = s.id + "_flatloc"; // ID für eindeutige Erkennung vergeben
			locInp.onfocus = () => activeInputId = s.id + "_flatloc";
			locInp.onblur = (e) => {
				this.handleBlur(e);
				// Aktuellen Planeten-Wert direkt aus dem DOM auslesen
				const planetInp = grid.querySelector(`#${CSS.escape(s.id + "_flatplanet")}`);
				const currentPlanet = planetInp ? planetInp.value : loc.planet;
				this.handleLocationMove(s.id, loc.id, e.target.value, currentPlanet);
			};
			locGroup.appendChild(locLbl); locGroup.appendChild(locInp);
			grid.appendChild(locGroup);

			const pGroup = this.createCombobox(
				"Planet", 
				this.lists.planets, 
				loc.planet, 
				"Planet", 
				s.id + "_flatplanet",
				(newVal) => {
					// Aktuellen Location-Wert direkt aus dem DOM auslesen (verhindert Überschreiben durch veraltete Closure-Werte)
					const locInpEl = grid.querySelector(`#${CSS.escape(s.id + "_flatloc")}`);
					const currentLocName = locInpEl ? locInpEl.value : loc.name;
					this.handleLocationMove(s.id, loc.id, currentLocName, newVal);
				}
			);
			grid.appendChild(pGroup);
		}
		
		if (!isFlatMode) {
			sDiv.draggable = true;
			
			let downTarget = null;
			sDiv.addEventListener('mousedown', (e) => {
				downTarget = e.target;
				if (e.target.closest('input, button, .combobox, .suggestions')) {
					sDiv.draggable = false;
				}
			});

			window.addEventListener('mouseup', () => {
				sDiv.draggable = true;
			});
			
			sDiv.addEventListener('dragstart', (e) => {
				if (downTarget && downTarget.closest('input, button, .combobox, .suggestions')) {
					e.preventDefault();
					return;
				}

				const dragData = { sightingId: s.id, oldLocId: loc.id };
				e.dataTransfer.setData('text/plain', JSON.stringify(dragData));
				e.dataTransfer.effectAllowed = 'move';
				
				// Visuelles Feedback beim Ziehen
				setTimeout(() => sDiv.style.opacity = '0.4', 0); 
			});

			sDiv.addEventListener('dragend', () => {
				sDiv.style.opacity = '1';
				downTarget = null;
				sDiv.draggable = true;
			});
		}

		sDiv.appendChild(grid);
		return sDiv;
	},

	populateFilterDropdowns: function() {
		const pSelect = document.getElementById('filterPlanet');
		const sSelect = document.getElementById('filterStatus');
		const currP = pSelect.value;
		const currS = sSelect.value;
		pSelect.innerHTML = '<option value="all">Alle Planeten</option>';
		(this.lists.planets || []).forEach(p => {
			const opt = document.createElement('option'); opt.value = p; opt.textContent = p;
			pSelect.appendChild(opt);
		});
		pSelect.value = currP;
		
		sSelect.innerHTML = '<option value="all">Alle Status</option>';
		(this.lists.status || []).forEach(s => {
			const val = typeof s === 'string' ? s : s.name;
			const opt = document.createElement('option'); opt.value = val; opt.textContent = val;
			sSelect.appendChild(opt);
		});
		sSelect.value = currS;
	},

	openListManager: function() {
		document.getElementById('listManagerModal').style.display = 'flex';
		this.renderListManager();
	},
	
	closeListManager: function() {
		document.getElementById('listManagerModal').style.display = 'none';
	},
	
	renderListManager: function() {
		const container = document.getElementById('listManagerBody');
		container.innerHTML = "";
		
		const createListSection = (title, key, placeholder, hasColor = false) => {
			const section = document.createElement('div');
			section.className = "list-manager-block";
			
			const headerRow = document.createElement('div');
			headerRow.style.display = "flex";
			headerRow.style.justifyContent = "space-between";
			headerRow.style.alignItems = "center";
			headerRow.style.marginBottom = "10px";

			const h3 = document.createElement('h3'); 
			h3.textContent = title;
			h3.style.margin = "0";
			headerRow.appendChild(h3);

			// Reset-Button nur für Admins anzeigen und aufrufbar machen
			if (app.isAdmin) {
				const resetBtn = document.createElement('button');
				resetBtn.className = "btn-danger";
				resetBtn.textContent = "Reset";
				resetBtn.style.padding = "4px 10px";
				resetBtn.style.fontSize = "12px";
				resetBtn.tabIndex = -1;
				resetBtn.onclick = () => {
					if (!app.isAdmin) return;
					if (!confirm(`Möchtest du die ${title}-Liste wirklich auf die Standardwerte zurücksetzen?`)) return;
					db.ref(`reconBericht/lists/${key}`).set(JSON.parse(JSON.stringify(app.defaultLists[key])));
				};
				headerRow.appendChild(resetBtn);
			}

			section.appendChild(headerRow);
			
			const inputRow = document.createElement('div'); 
			inputRow.className = "list-input-row";
			
			const inp = document.createElement('input'); 
			inp.type = "text"; 
			inp.placeholder = placeholder;
			inputRow.appendChild(inp);
			
			let colorInp = null;
			if (hasColor) {
				colorInp = document.createElement('input');
				colorInp.type = "color";
				colorInp.value = "#ffffff";
				colorInp.style.width = "40px";
				colorInp.style.padding = "0";
				colorInp.style.background = "transparent";
				colorInp.style.border = "none";
				colorInp.style.cursor = "pointer";
				inputRow.appendChild(colorInp);
			}
			
			const btn = document.createElement('button'); 
			btn.className = "btn-success"; 
			btn.textContent = "Hinzufügen";
			inputRow.appendChild(btn);
			
			const doAdd = () => {
				const val = inp.value.trim();
				if (!val) return;
				
				const arr = this.lists[key] || [];
				
				const exists = arr.some(x => {
					if (typeof x === 'string') return x === val;
					return x.name === val;
				});
				
				if (exists) {
					alert("Eintrag existiert bereits!");
					return;
				}
				
				const newItem = hasColor ? { name: val, color: colorInp.value } : val;
				const newArr = [...arr, newItem];
				
				newArr.sort((a, b) => {
					const nameA = typeof a === 'string' ? a : a.name;
					const nameB = typeof b === 'string' ? b : b.name;
					return nameA.localeCompare(nameB);
				});
				
				db.ref(`reconBericht/lists/${key}`).set(newArr);
				inp.value = "";
			};
			
			btn.onclick = doAdd;
			inp.onkeypress = (e) => { if (e.key === 'Enter') doAdd(); };
			
			section.appendChild(inputRow);
			
			const listCont = document.createElement('div'); 
			listCont.className = "list-items-container";
			
			const arr = this.lists[key] || [];
			arr.forEach(item => {
				const row = document.createElement('div'); 
				row.className = "list-item-row";
				
				const isObj = typeof item !== 'string';
				const itemName = isObj ? item.name : item;
				const itemColor = isObj ? item.color : null;
				
				const spanWrapper = document.createElement('div');
				spanWrapper.style.display = 'flex';
				spanWrapper.style.alignItems = 'center';
				spanWrapper.style.gap = '10px';
				
				if (hasColor) {
					const cBox = document.createElement('div');
					cBox.style.width = '15px';
					cBox.style.height = '15px';
					cBox.style.borderRadius = '3px';
					cBox.style.backgroundColor = itemColor || '#3a3a3a';
					spanWrapper.appendChild(cBox);
				}
				
				const sp = document.createElement('span'); 
				sp.textContent = itemName;
				spanWrapper.appendChild(sp);
				
				const del = document.createElement('button'); 
				del.className = "delete-btn"; 
				del.title = `"${itemName}" löschen`; 
				del.tabIndex = -1;
				del.innerHTML = '<span class="material-icons-outlined">delete</span>';
				
				del.onclick = () => {
					if (!confirm(`"${itemName}" wirklich löschen?`)) return;
					
					const filtered = arr.filter(x => {
						if (typeof x === 'string') return x !== itemName;
						return x.name !== itemName;
					});
					db.ref(`reconBericht/lists/${key}`).set(filtered);
				};
				
				row.appendChild(spanWrapper); 
				row.appendChild(del);
				listCont.appendChild(row);
			});
			section.appendChild(listCont);
			return section;
		};
		
		container.appendChild(createListSection("Planeten", "planets", "Neuer Planet..."));
		container.appendChild(createListSection("Schiffe", "ships", "Neues Schiff..."));
		container.appendChild(createListSection("Status", "status", "Neuer Status...", true));
	},

	openHistory: function(locId, sightingId) {
		const loc = this.data.locations.find(l => l.id === locId);
		const sighting = loc?.sightings.find(s => s.id === sightingId);
		if(!sighting) return;
		const container = document.getElementById('historyBody');
		container.innerHTML = "";
		const histArr = objToArray(sighting.history || {});
		histArr.sort((a,b) => new Date(b.timestamp) - new Date(a.timestamp));
		if (histArr.length === 0) {
			container.innerHTML = '<div style="color:#666; text-align:center; padding:20px;">Noch keine Änderungen aufgezeichnet.</div>';
		} else {
			const table = document.createElement('table'); table.className = "history-table";
			const thead = document.createElement('thead');
			
			thead.innerHTML = '<tr><th style="width: 140px;">Zeit</th><th style="width: 100px;">Feld</th><th>Änderung</th><th style="width: 150px;">Benutzer</th></tr>';
			table.appendChild(thead);
			
			const tbody = document.createElement('tbody');
			histArr.forEach(entry => {
				const tr = document.createElement('tr');
				const userName = entry.changedBy ? escapeHtml(entry.changedBy) : "<em>Unbekannt</em>";
				
				tr.innerHTML = `<td>${formatDate(entry.timestamp)}</td><td>${this.fieldLabels[entry.field] || entry.field}</td><td><span class="old-val">${entry.oldVal||"<em>leer</em>"}</span> ➔ <span class="new-val">${entry.newVal||"<em>leer</em>"}</span></td><td>${userName}</td>`;
				tbody.appendChild(tr);
			});
			table.appendChild(tbody);
			container.appendChild(table);
		}
		document.getElementById('historyModal').style.display = 'flex';
	},
	closeHistory: function() { document.getElementById('historyModal').style.display = 'none'; },

	exportData: function() {
		const exportObj = { data: { locations: {} }, lists: this.lists };
		this.data.locations.forEach(loc => {
			const sObj = {};
			loc.sightings.forEach(s => sObj[s.id] = s);
			exportObj.data.locations[loc.id] = { ...loc, sightings: sObj };
		});
		const blob = new Blob([JSON.stringify(exportObj, null, 2)], {type: "application/json"});
		const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = "recon_bericht_firebase.json";
		a.click();
	},

	importData: function(inputElement) {
		const file = inputElement.files[0];
		if(!file) return;
		const reader = new FileReader();
		reader.onload = (e) => {
			try {
				const json = JSON.parse(e.target.result);
				let payloadData = null;
				let payloadLists = null;

				if (json.data && json.lists) {
					payloadData = json.data;
					payloadLists = json.lists;
				} else if (json.locations) {
					const locMap = {};
					json.locations.forEach(l => {
						const sMap = {};
						(l.sightings || []).forEach(s => sMap[s.id] = s);
						locMap[l.id] = { ...l, sightings: sMap };
					});
					payloadData = { locations: locMap };
					payloadLists = json.lists || {};
				} else {
					throw new Error("Unbekanntes Dateiformat.");
				}

				if(!payloadData) throw new Error("Keine Daten gefunden.");

				if(!confirm("Import überschreibt alle aktuellen Locations und Sichtungen. Fortfahren?")) return;
				
				const mergedLists = { ...this.lists }; 
				const listKeys = ["planets", "ships", "status"];

				listKeys.forEach(key => {
					const existingArr = mergedLists[key] || [];
					const importArr = payloadLists[key] || [];
					
					if (key === 'status') {
						const map = new Map();
						existingArr.forEach(i => map.set(typeof i === 'string' ? i : i.name, i));
						importArr.forEach(i => map.set(typeof i === 'string' ? i : i.name, i));
						
						mergedLists[key] = Array.from(map.values()).sort((a,b) => {
							const nA = typeof a === 'string' ? a : a.name;
							const nB = typeof b === 'string' ? b : b.name;
							return nA.localeCompare(nB);
						});
						return;
					}

					const mergedSet = new Set([...existingArr, ...importArr]);
					mergedLists[key] = Array.from(mergedSet).sort();
				});

				db.ref("reconBericht").update({
					"data/locations": payloadData.locations || {},
					"lists": mergedLists
				});
				
			} catch(err) { alert("Fehler beim Import: " + err.message); }
		};
		reader.readAsText(file);
		inputElement.value = ""; 
	},

	resetAll: function() {
		if(confirm("ACHTUNG: Alle Locations und Sichtungen werden gelöscht. Listen bleiben erhalten. Fortfahren?")) {
			db.ref("reconBericht/data/locations").set(null);
		}
	},

	setupResizeHandler: function(cardElement, handleElement) {
		handleElement.onmousedown = (e) => {
			e.preventDefault();
			const startX = e.clientX, startWidth = currentCardWidth;
			const parent = document.getElementById('reportContainer');
			const onMouseMove = (me) => {
				let maxWidth = parent.clientWidth;
				let nw = startWidth + (me.clientX - startX);
				if (nw < 320) nw = 320;
				if (nw >= maxWidth) nw = maxWidth;
				this.applyCardWidth(nw);
			};
			const onMouseUp = () => { window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); };
			window.addEventListener('mousemove', onMouseMove); window.addEventListener('mouseup', onMouseUp);
		};
	},
};

(function() {
  const btn = document.getElementById("headerLeftBtn"), menu = document.getElementById("itemsDropdown");
  if (!btn || !menu) return;
  const toggleMenu = (e) => { e.stopPropagation(); menu.classList.toggle("show"); };
  btn.addEventListener("click", toggleMenu);
  menu.addEventListener("mousedown", (e) => {
	const item = e.target.closest(".dropdown-item"), url = item?.getAttribute("data-url");
	if (!url) return;
	if (e.button === 1 || e.button === 0) window.open(url, (e.button === 1 ? "_blank" : "_self"));
	menu.classList.remove("show");
  });
  document.addEventListener("click", () => menu.classList.remove("show"));
})();

function applyRoleRestrictions(userData) {
	if (!userData || !userData.groups) return;

	const hasAccess = userData.groups.Recon || userData.groups.Admin;

	if (hasAccess) {
		document.body.classList.remove('restricted-mode');
		document.querySelectorAll('input').forEach(inp => inp.disabled = false);
		return;
	}

	document.body.classList.add('restricted-mode');
	document.querySelectorAll('input').forEach(inp => {
		if (inp.id !== 'showStatusOverview') {
			inp.disabled = true;
		}
	});
}

function initPresence(user, userData) {
	if (!firebase.database) return;

	const presenceRef = firebase.database().ref("reconBericht/presence");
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

		// Tooltip-Inhalt dynamisch befüllen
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

					// Prüfen, ob es der eigene Benutzer ist
					const isSelf = uid === user.uid;
					const item = document.createElement("div");
					item.style.display = "flex";
					item.style.alignItems = "center";
					item.style.gap = "6px";

					const displayNameFormatted = isSelf 
						? `${escapeHtml(pUser.displayName)} <span style="opacity: 0.6; font-weight: normal;">(Du)</span>` 
						: escapeHtml(pUser.displayName);

					item.innerHTML = `<span style="width: 6px; height: 6px; background-color: #00c516; border-radius: 50%; display: inline-block;"></span> <span>${displayNameFormatted}</span>`;
					listContainer.appendChild(item);
				});
			}
		}

		// Hover-Event-Listener für das Badge einmalig binden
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

function handleAuth(user) {
	if (!user && window.location.protocol === "file:") {
		if (confirm("Möchtest du dich jetzt über die local-auth.js anmelden?")) {
			const script = document.createElement('script');
			script.src = '../local-auth.js';
			document.head.appendChild(script);
		}
		return;
    }
	
	const currentUrl = encodeURIComponent(window.location.href);
	const loginUrl = `https://deltafleet-webapp.web.app/?redirect=${currentUrl}`;

	// Unangemeldete Benutzer direkt zur Startseite schicken
	if (!user) {
		window.location.href = loginUrl;
		return;
	}
	
	const userRef = firebase.database().ref("users/" + user.uid);
	
	userRef.once("value").then(snap => {
		const userData = snap.exists() ? snap.val() : {};
		
		// Wenn kein Anzeigename vorhanden ist, ebenfalls zur Startseite schicken
		if (!userData.displayName || userData.displayName.trim() === "") {
			window.location.href = loginUrl;
			return;
		}

		applyRoleRestrictions(userData);
		
		app.currentUserDisplayName = userData.displayName;
		app.isAdmin = !!(userData.groups && userData.groups.Admin); // Admin-Status setzen
		
		const updateData = {
			loginname: user.displayName || user.email || "-",
			createdAt: user.metadata?.creationTime || "-",
			lastLogin: user.metadata?.lastSignInTime || "-"
		};
		
		if (!userData.groups) {
			updateData.groups = { User: true };
		}
		
		userRef.update(updateData).catch(err => console.error("Datenbank-Update fehlgeschlagen:", err));
		
		initPresence(user, userData);
		
		if (app.initialized) return;
		
		app.init();
		app.initialized = true;
		console.log("app initialized");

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
			firebase.database().ref("reconBericht/presence/" + currentUser.uid).remove().catch(() => {});
		}
		firebase.auth().signOut().catch(error => console.error("Logout fehlgeschlagen:", error));
		closeModal();
	});
})();

(function initReset() {
	const resetBtn = document.getElementById("resetBtn");
	const resetModal = document.getElementById("resetModal");
	const confirmBtn = document.getElementById("confirmResetBtn");
	const cancelBtn = document.getElementById("cancelResetBtn");
	
	if (!resetBtn || !resetModal || !confirmBtn || !cancelBtn) return;
	
	function closeModal() {
		resetModal.classList.add("hidden");
	}

	resetBtn.addEventListener("click", () => {
		resetModal.classList.remove("hidden");
	});

	cancelBtn.addEventListener("click", closeModal);

	let resetDownTarget = null;
	resetModal.addEventListener("mousedown", (e) => {
		resetDownTarget = e.target;
	});

	resetModal.addEventListener("click", (e) => {
		if (e.target !== resetModal || resetDownTarget !== resetModal) return;
		closeModal();
	});

	confirmBtn.addEventListener("click", () => {
		db.ref("reconBericht/data/locations").set(null);
		closeModal();
	});
})();

(function initDeleteLocation() {
	const deleteModal = document.getElementById("deleteLocationModal");
	const confirmBtn = document.getElementById("confirmDeleteLocationBtn");
	const cancelBtn = document.getElementById("cancelDeleteLocationBtn");
	
	if (!deleteModal || !confirmBtn || !cancelBtn) return;
	
	let locationIdToDelete = null;
	
	window.openDeleteLocationModal = function(id) {
		locationIdToDelete = id;
		deleteModal.classList.remove("hidden");
	};

	function closeModal() {
		deleteModal.classList.add("hidden");
		locationIdToDelete = null;
	}

	cancelBtn.addEventListener("click", closeModal);

	let deleteDownTarget = null;
	deleteModal.addEventListener("mousedown", (e) => {
		deleteDownTarget = e.target;
	});

	deleteModal.addEventListener("click", (e) => {
		if (e.target !== deleteModal || deleteDownTarget !== deleteModal) return;
		closeModal();
	});

	confirmBtn.addEventListener("click", () => {
		if (locationIdToDelete) {
			db.ref(`reconBericht/data/locations/${locationIdToDelete}`).set(null);
		}
		closeModal();
	});
})();