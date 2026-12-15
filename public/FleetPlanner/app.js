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

const app = {
	db: null,

	elements: {},

	state: {
		data: { setups: {}, users: {}, fleetSetupLinks: {}, events: {} },
		shipList: [],
		activeSetupId: null,
		activeRoleInputId: null,
		activeFleetNameInputId: null,
		activeShipNameInputId: null,
		setupToDeleteId: null,
		pendingUrlSetupId: null,
		urlSetupEvaluated: false,
		presenceLoaded: false,
		presenceUsers: {},
		currentUserId: null
	},
  
	handleDbError: function(err, inputEl) {
		console.error("Datenbankfehler:", err);
		if (err && (err.code === 'PERMISSION_DENIED' || err.message?.includes('PERMISSION_DENIED'))) {
			alert("Die Aktion konnte nicht gespeichert werden. Bitte überprüfe deine Eingaben (z. B. erlaubte Zeichen oder Länge entsprechen nicht den Vorgaben).");
		} else {
			alert("Ein unerwarteter Fehler ist aufgetreten.");
		}
		if (inputEl && typeof inputEl.classList === 'object') {
			inputEl.classList.add("error");
		}
	},

	init: function() {
		this.db = firebase.database();
		this.state.pendingUrlSetupId = this.getSetupIdFromUrl();
		this.state.urlSetupEvaluated = false;
		console.log("[URL-DEBUG] init -> pendingUrlSetupId:", this.state.pendingUrlSetupId, "href:", window.location.href); //DEBUG

		this.cacheElements();
		this.bindEvents();
		this.startListeners();

		this.render();
	},

	getSetupIdFromUrl: function() {
		const params = new URLSearchParams(window.location.search);
		const id = params.get("seetup");
		return id && id.trim() !== "" ? id.trim() : null;
	},

	syncUrlWithSetupId: function(setupId) {
		if (!setupId) return;
		const url = new URL(window.location.href);
		const currentParam = url.searchParams.get("seetup");
		console.log("[URL-DEBUG] syncUrlWithSetupId -> setupId:", setupId, "currentParam:", currentParam, "activeSetupId:", this.state.activeSetupId);
		if (currentParam === setupId) return;
		url.searchParams.set("seetup", setupId);
		window.history.replaceState({}, "", url.toString());
	},

	hasOtherActiveUsers: function() {
		const presence = this.state.presenceUsers || {};
		const myUid = this.state.currentUserId;
		return Object.keys(presence).some(uid => {
			if (myUid && uid === myUid) return false;
			return Boolean(presence[uid] && presence[uid].displayName);
		});
	},

	getOtherActiveUserNames: function() {
		const presence = this.state.presenceUsers || {};
		const myUid = this.state.currentUserId;
		return Object.keys(presence)
			.filter(uid => uid !== myUid && presence[uid]?.displayName)
			.map(uid => presence[uid].displayName);
	},

	evaluatePendingUrlSetup: function() {
		if (this.state.urlSetupEvaluated) return;
		const targetId = this.state.pendingUrlSetupId;
		const setups = this.state.data.setups || {};
		const setupExists = Boolean(targetId && setups[targetId]);

		if (!targetId) {
			this.state.urlSetupEvaluated = true;
			if (this.state.activeSetupId) {
				this.syncUrlWithSetupId(this.state.activeSetupId);
			}
			return;
		}

		if (!setupExists) {
			return;
		}

		if (!this.state.presenceLoaded) {
			return;
		}

		this.state.urlSetupEvaluated = true;

		if (!this.hasOtherActiveUsers()) {
			this.switchSetup(targetId);
			return;
		}

		this.openSwitchSetupModal(targetId);
	},

	openSwitchSetupModal: function(targetSetupId) {
		const modal = document.getElementById("switchSetupModal");
		const usersEl = document.getElementById("switchSetupActiveUsers");
		const targetSetup = this.state.data.setups?.[targetSetupId];

		if (!modal) {
			this.switchSetup(targetSetupId);
			return;
		}

		this.state.pendingUrlSetupId = targetSetupId;

		if (usersEl) {
			const names = this.getOtherActiveUserNames();
			const setupLabel = targetSetup?.name ? `„${targetSetup.name}“` : targetSetupId;
			usersEl.textContent = names.length > 0
				? `Ziel-Aufstellung: ${setupLabel} · Aktiv: ${names.join(", ")}`
				: `Ziel-Aufstellung: ${setupLabel}`;
		}

		modal.classList.remove("hidden");
	},

	cacheElements: function() {
		const el = id => document.getElementById(id);

		this.elements.crewNameInput = el("crewName");
		this.elements.addCrewBtn = el("addCrewBtn");
		this.elements.clearCrewNameBtn = el("clearCrewNameBtn");
    
		this.elements.addFleetBtn = el("addFleetBtn");
		this.elements.fleetNameInput = el("fleetName");
    
		this.elements.setupNameInput = el("fleetNameInput");
		this.elements.newSetupBtn = el("newFleetBtn");
		this.elements.noFleetMessage = el("noFleetMessage");

		this.elements.fleetListBtn = el("fleetListBtn");
		this.elements.fleetListModal = el("fleetListModal");
		this.elements.closeFleetListModalBtn = el("closeFleetListModalBtn");
		this.elements.fleetListContainer = el("fleetListContainer");

		this.elements.crewListEl = el("crewList");
		this.elements.fleetOverviewEl = el("fleetOverview");
		this.elements.exportBtn = el("exportBtn");
		this.elements.importBtn = el("importBtn");
		this.elements.resetBtn = el("resetBtn");
	},

	bindEvents: function() {
		const e = this.elements;

		if (e.addCrewBtn) e.addCrewBtn.onclick = () => this.addCrew();
		if (e.clearCrewNameBtn) {
			e.clearCrewNameBtn.onclick = () => { 
				e.crewNameInput.value = "";
				e.crewNameInput.classList.remove("error");
				this.safeRender(); 
				e.clearCrewNameBtn.classList.remove("clear-input-touched"); 
			};
		}
		if (e.addFleetBtn) e.addFleetBtn.onclick = () => this.addFleet();
		if (e.exportBtn) e.exportBtn.onclick = () => this.exportData();
		if (e.importBtn) e.importBtn.onclick = () => this.importData();

		if (e.crewNameInput) {
			e.crewNameInput.oninput = () => {
				e.crewNameInput.classList.remove("error");
				this.safeRender();
			};
		}
	
		if (e.fleetNameInput) {
			e.fleetNameInput.oninput = () => {
				e.fleetNameInput.classList.remove("error");
			};
		}

		if (e.newSetupBtn) e.newSetupBtn.onclick = () => this.addSetup();
		if (e.setupNameInput) e.setupNameInput.oninput = ev => this.updateSetupName(ev.target.value);

		if (e.fleetListBtn) e.fleetListBtn.onclick = () => e.fleetListModal.classList.remove("hidden");
		if (e.closeFleetListModalBtn) e.closeFleetListModalBtn.onclick = () => e.fleetListModal.classList.add("hidden");
		if (e.fleetListModal) {
			let fleetListDownTarget = null;
			e.fleetListModal.addEventListener("mousedown", ev => {
				fleetListDownTarget = ev.target;
			});
			e.fleetListModal.onclick = ev => {
				if (ev.target !== e.fleetListModal || fleetListDownTarget !== e.fleetListModal) return;
				e.fleetListModal.classList.add("hidden");
			};
		}
	},

	startListeners: function() {
		this.db.ref("/fleetplanner/setups").on("value", snap => {
			this.state.data.setups = snap.val() || {};

			if (!this.state.activeSetupId || !this.state.data.setups[this.state.activeSetupId]) {
				const ids = Object.keys(this.state.data.setups);
				this.state.activeSetupId = ids.length > 0 ? ids[0] : null;
			}

			this.evaluatePendingUrlSetup();
			this.safeRender();
		});

		this.db.ref("/fleetplanner/activeSetupId").on("value", snap => {
			const remoteActiveId = snap.val();
			if (!remoteActiveId) return;
			if (!this.state.data.setups[remoteActiveId]) return;
			if (!this.state.urlSetupEvaluated && this.state.pendingUrlSetupId) return;

			const recentSwitch = this.state.lastLocalSwitch;
			if (recentSwitch && recentSwitch.id !== remoteActiveId && (Date.now() - recentSwitch.at) < 1500) {
				return;
			}

			if (remoteActiveId === this.state.activeSetupId) {
				this.syncUrlWithSetupId(remoteActiveId);
				return;
			}

			this.state.activeSetupId = remoteActiveId;
			this.syncUrlWithSetupId(remoteActiveId);
			this.safeRender();
		});

		this.db.ref("/users").on("value", snap => {
			this.state.data.users = snap.val() || {};
			this.safeRender();
		});
		
		this.db.ref("reconBericht/lists/ships").on("value", snap => {
			const val = snap.val();
			if (!val) {
				this.state.shipList = [];
			} else if (Array.isArray(val)) {
				this.state.shipList = val.filter(Boolean).map(s => typeof s === 'object' ? (s.name || s.title || '') : String(s));
			} else if (typeof val === 'object') {
				this.state.shipList = Object.values(val).map(s => typeof s === 'object' ? (s.name || s.title || Object.values(s)[0] || '') : String(s)).filter(Boolean);
			}
			this.safeRender(); // UI aktualisieren, sobald Schiffsliste da ist
		});
		
		this.db.ref("/events_and_calendar/fleet_setup_links").on("value", snap => {
			this.state.data.fleetSetupLinks = snap.val() || {};
			this.safeRender();
		});

		this.db.ref("/events_and_calendar/events").on("value", snap => {
			this.state.data.events = snap.val() || {};
			this.safeRender();
		});
	},

	objToArray: function(o) {
		if (!o) return [];
		return Object.keys(o).map(k => ({ id: k, ...o[k] }));
	},

	safeRender: function() {
		if (!this.state.activeRoleInputId && !this.state.activeFleetNameInputId && !this.state.activeShipNameInputId) {
			this.render();
		}
	},

	addSetup: function() {
		const id = crypto.randomUUID();
		const user = firebase.auth().currentUser;
		const timestamp = new Date().toISOString();
	
		let creatorName = "Unbekannt";
		if (user) {
			const dbUser = this.state.data.users?.[user.uid];
			creatorName = dbUser?.displayName || user.displayName || user.email || "Unbekannt";
		}

		this.db.ref(`/fleetplanner/setups/${id}`).set({
			id: id,
			name: "Neue Flotte",
			createdAt: timestamp,
			updatedAt: timestamp,
			creatorName: creatorName,
			crew: {},
			fleets: {}
		}).catch(err => this.handleDbError(err));
    
		this.state.activeSetupId = id;
		this.switchSetup(id);
	},

	switchSetup: function(id) {
		this.state.activeSetupId = id;
		this.state.lastLocalSwitch = { id, at: Date.now() };
		this.syncUrlWithSetupId(id);
		this.db.ref("/fleetplanner/activeSetupId").set(id).catch(err => this.handleDbError(err));
		if (this.elements.fleetListModal) {
			this.elements.fleetListModal.classList.add("hidden");
		}
		this.safeRender();
	},

	deleteSetup: function(id) {
		if (!id) return;
		this.openDeleteSetupModal(id);
	},

	openDeleteSetupModal: function(id) {
		if (!id) return;
		this.state.setupToDeleteId = id;
		const modal = document.getElementById("deleteSetupModal");
		if (modal) modal.classList.remove("hidden");
	},

	updateSetupName: function(name) {
		if (!this.state.activeSetupId) return;
	
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		this.db.ref().update({
			[`${basePath}/name`]: name,
			[`${basePath}/updatedAt`]: new Date().toISOString()
		}).then(() => {
			if (this.elements.setupNameInput) {
				this.elements.setupNameInput.classList.remove("error");
			}
		}).catch(err => this.handleDbError(err, this.elements.setupNameInput));
	},

	updateFleetNameInline: function(fleetId, name, inputEl) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const updates = {};
		updates[`${basePath}/fleets/${fleetId}/name`] = name;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		this.db.ref().update(updates).then(() => {
			if (inputEl) inputEl.classList.remove("error");
		}).catch(err => this.handleDbError(err, inputEl));
	},

	updateShipNameInline: function(fleetId, shipId, name, inputEl) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const updates = {};
		updates[`${basePath}/fleets/${fleetId}/ships/${shipId}/name`] = name;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		this.db.ref().update(updates).then(() => {
			if (inputEl) inputEl.classList.remove("error");
		}).catch(err => this.handleDbError(err, inputEl));
	},

	addCrew: function() {
		if (!this.state.activeSetupId) return;
	
		const input = this.elements.crewNameInput;
		if (!input) return;

		const name = input.value.trim();
		if (!name) {
			input.classList.add("error");
			return;
		}

		input.classList.remove("error");

		const currentSetup = this.state.data.setups[this.state.activeSetupId];
		const dbCrew = currentSetup.crew || {};
		const dbUsers = this.state.data.users || {};

		const nameLower = name.toLowerCase();

		let used = Object.values(dbCrew).some(c => c.name && c.name.toLowerCase() === nameLower);
		if (used) {
			alert("Diese Person existiert bereits!");
			return;
		}

		used = Object.values(dbUsers).some(u => u.displayName && u.displayName.toLowerCase() === nameLower); 
		if (used) {
			alert("Diese Person existiert bereits!");
			return;
		}

		const id = crypto.randomUUID();
		this.db.ref(`/fleetplanner/setups/${this.state.activeSetupId}/crew/${id}`).set({
			id, name,
			ship: null,
			assigned: false,
			role: "",
			request: ""
		}).then(() => {
			input.value = "";
			this.safeRender();
		}).catch(err => this.handleDbError(err, input));
	},

	addFleet: function() {
		if (!this.state.activeSetupId) return;
		
		const input = this.elements.fleetNameInput;
		if (!input) return;

		const name = input.value.trim();
		if (!name) {
			input.classList.add("error");
			return;
		}

		input.classList.remove("error");

		const id = crypto.randomUUID();
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		
		const updates = {};
		updates[`${basePath}/fleets/${id}`] = { id, name, ships: {} };
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		this.db.ref().update(updates).then(() => {
			this.elements.fleetNameInput.value = "";
		}).catch(err => this.handleDbError(err, input));
	},

	deleteFleet: function(fleetId) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const activeSetup = this.state.data.setups[this.state.activeSetupId];
    
		const fleet = activeSetup.fleets?.[fleetId];
		if (!fleet) return;

		const updates = {};

		if (fleet.ships) {
			for (const sid in fleet.ships) {
				const ship = fleet.ships[sid];
				if (!ship.crew) continue;
        
				for (const cid in ship.crew) {
					updates[`${basePath}/crew/${cid}/ship`] = null;
					updates[`${basePath}/crew/${cid}/assigned`] = false;
					updates[`${basePath}/updatedAt`] = new Date().toISOString();
				}
			}
		}

		this.db.ref().update(updates).then(() => {
			this.db.ref(`${basePath}/fleets/${fleetId}`).set(null).catch(err => this.handleDbError(err));
		}).catch(err => this.handleDbError(err));
	},

	addShip: function(fleetId, inputEl) {
		if (!this.state.activeSetupId) return;
		if (!inputEl) return;
	
		const name = inputEl.value.trim();
		if (!name) {
			inputEl.classList.add("error");
			return;
		}

		inputEl.classList.remove("error");

		const shipId = crypto.randomUUID();
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;

		const updates = {};
		updates[`${basePath}/fleets/${fleetId}/ships/${shipId}`] = { id: shipId, name, crew: {} };
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		this.db.ref().update(updates).then(() => {
			inputEl.value = "";
		}).catch(err => this.handleDbError(err, inputEl));
	},

	deleteShip: function(fleetId, shipId) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const activeSetup = this.state.data.setups[this.state.activeSetupId];
		const ship = activeSetup.fleets?.[fleetId]?.ships?.[shipId];
    
		if (!ship) return;

		const updates = {};

		if (ship.crew) {
			for (const cid in ship.crew) {
				updates[`${basePath}/crew/${cid}/ship`] = null;
				updates[`${basePath}/crew/${cid}/assigned`] = false;
				updates[`${basePath}/updatedAt`] = new Date().toISOString();
			}
		}

		this.db.ref().update(updates).then(() =>
			this.db.ref(`${basePath}/fleets/${fleetId}/ships/${shipId}`).set(null).catch(err => this.handleDbError(err))
		).catch(err => this.handleDbError(err));
	},

	moveShip: function(shipId, oldFleetId, newFleetId) {
		if (!this.state.activeSetupId) return;
		if (oldFleetId === newFleetId) return;

		const activeSetup = this.state.data.setups[this.state.activeSetupId];
		const shipData = activeSetup.fleets?.[oldFleetId]?.ships?.[shipId];
    
		if (!shipData) return;

		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const updates = {};
		updates[ `${basePath}/fleets/${newFleetId}/ships/${shipId}`] = shipData;
		updates[ `${basePath}/fleets/${oldFleetId}/ships/${shipId}`] = null;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		if (shipData.crew) {
			for (const cid in shipData.crew) {
				updates[`${basePath}/crew/${cid}/leader`] = null;
			}
		}

		this.db.ref().update(updates).catch(err => this.handleDbError(err));
	},

	assignCrew: function(shipId, fleetId, crewId) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const activeSetup = this.state.data.setups[this.state.activeSetupId];

		let oldFleetId = null;
		const crewMember = activeSetup.crew?.[crewId];
		if (crewMember && crewMember.ship) {
			const fleets = activeSetup.fleets || {};
			for (const fId in fleets) {
				if (fleets[fId].ships?.[crewMember.ship]) {
					oldFleetId = fId;
					break;
				}
			}
		}

		const updates = {};

		updates[`${basePath}/crew/${crewId}/ship`] = shipId;
		updates[`${basePath}/crew/${crewId}/assigned`] = true;

		if (oldFleetId && oldFleetId !== fleetId) {
			updates[`${basePath}/crew/${crewId}/leader`] = null;
		}

		updates[`${basePath}/fleets/${fleetId}/ships/${shipId}/crew/${crewId}`] = true;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		const fleets = this.state.data.setups[this.state.activeSetupId].fleets || {};
		for (const fId in fleets) {
			const ships = fleets[fId].ships || {};
			for (const sId in ships) {
				if (fId == fleetId && sId == shipId) continue;
				if (!ships[sId].crew || !ships[sId].crew[crewId]) continue;

				updates[`${basePath}/fleets/${fId}/ships/${sId}/crew/${crewId}`] = null;
			}
		}

		this.db.ref().update(updates).catch(err => this.handleDbError(err));
	},

	unassignCrew: function(cid) {
		if (!this.state.activeSetupId) return;
		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const updates = {};

		updates[`${basePath}/crew/${cid}/ship`] = null;
		updates[`${basePath}/crew/${cid}/assigned`] = false;
		updates[`${basePath}/crew/${cid}/leader`] = null;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		const fleets = this.state.data.setups[this.state.activeSetupId].fleets || {};
		for (const fId in fleets) {
			const ships = fleets[fId].ships || {};
			for (const sId in ships) {
				if (!ships[sId].crew || !ships[sId].crew[cid]) continue;
				updates[`${basePath}/fleets/${fId}/ships/${sId}/crew/${cid}`] = null;
			}
		}

		this.db.ref().update(updates).catch(err => this.handleDbError(err));
	},
	
	getLinkedEventInfo: function(setupId) {
		if (!setupId) return null;
		const targetSetupId = String(setupId);
		const links = this.state.data.fleetSetupLinks || {};

		for (const [key, link] of Object.entries(links)) {
			if (!link || !link.setupId) continue;
			if (String(link.setupId) !== targetSetupId) continue;

			const eventId = String(link.eventId ?? key);
			const eventData = this.state.data.events?.[eventId];
			const eventName = eventData?.titel || "Unbenanntes Event";

			return { eventId, eventName };
		}

		return null;
	},

	renderFleetList: function() {
		const container = this.elements.fleetListContainer;
		if (!container) return;

		container.innerHTML = "";
		const setups = this.state.data.setups || {};
		const setupList = this.objToArray(setups);

		if (setupList.length === 0) {
			container.innerHTML = "<div class='no-fleet-message'>Keine Aufstellungen vorhanden</div>";
			return;
		}

		setupList.forEach(setup => {
			const el = document.createElement("div");
			el.className = "fleet-list-entry";
	  
			el.onclick = () => this.switchSetup(setup.id);
			el.title = "ID: " + setup.id;

			const infoDiv = document.createElement("div");
			infoDiv.className = "fleet-list-info";

			const nameSpan = document.createElement("div");
			nameSpan.className = "fleet-list-name";
			nameSpan.textContent = setup.name ? setup.name : "<kein Name>";
			infoDiv.appendChild(nameSpan);

			const detailsDiv = document.createElement("div");
			detailsDiv.className = "fleet-list-details";
      
			const creator = setup.creatorName || "Unbekannt";
			const created = this.formatDate(setup.createdAt);
			const updated = this.formatDate(setup.updatedAt);
			detailsDiv.textContent = `Ersteller: ${creator} | Erstellt: ${created} | Aktualisiert: ${updated}`;
			infoDiv.appendChild(detailsDiv);

			const actionsDiv = document.createElement("div");
			actionsDiv.className = "fleet-list-actions";

			const linkedEvent = this.getLinkedEventInfo(setup.id);
			if (linkedEvent) {
				const linkIndicator = document.createElement("span");
				linkIndicator.className = "fleet-setup-linked-indicator";
				const tooltipText = `Verknüpftes Event: ${linkedEvent.eventName} (ID: ${linkedEvent.eventId})`;
				linkIndicator.title = tooltipText;
				linkIndicator.setAttribute("aria-label", tooltipText);
				linkIndicator.innerHTML = '<span class="material-icons-outlined">link</span>';
				actionsDiv.appendChild(linkIndicator);
			}

			const delBtn = document.createElement("button");
			delBtn.className = "delete-btn";
			delBtn.title = "Aufstellung löschen";
			delBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
			delBtn.onclick = e => {
				e.stopPropagation();
				this.deleteSetup(setup.id);
			};
			actionsDiv.appendChild(delBtn);

			el.appendChild(infoDiv);
			el.appendChild(actionsDiv);

			if (setup.id === this.state.activeSetupId) {
				el.classList.add("activeEntry");
			}
			container.appendChild(el);
		});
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

	render: function() {
		this.renderFleetList();

		const setupsExist = Object.keys(this.state.data.setups || {}).length > 0;
    
		const crewPanel = document.querySelector(".panel.crew-panel");
		const h2Elements = document.getElementsByTagName("h2");
		let fleetsH2 = null;
		for (let i = 0; i < h2Elements.length; i++) {
			if (h2Elements[i].textContent.includes("Flotten & Schiffe")) {
				fleetsH2 = h2Elements[i];
				break;
			}
		}
		const topRow = document.querySelector(".fleet-add-row.top-row");
		const noFleetMessage = this.elements.noFleetMessage;
		const setupNameInput = this.elements.setupNameInput;
		const fleetNameWrapper = document.getElementById("fleetName-wrapper");

		if (!setupsExist) {
			if (setupNameInput) setupNameInput.classList.add("hidden");
			if (this.elements.fleetListBtn) this.elements.fleetListBtn.classList.add("hidden");
			if (this.elements.exportBtn) this.elements.exportBtn.classList.add("hidden");
			if (this.elements.resetBtn) this.elements.resetBtn.classList.add("hidden");
			if (fleetNameWrapper) fleetNameWrapper.classList.add("no-fleet");

			if (crewPanel) crewPanel.style.display = "none";
			if (fleetsH2) fleetsH2.style.display = "none";
			if (topRow) topRow.style.display = "none";
			if (noFleetMessage) noFleetMessage.style.display = "flex";
			if (setupNameInput) setupNameInput.value = "";
        
			if (this.elements.crewListEl) this.elements.crewListEl.innerHTML = "";
			if (this.elements.fleetOverviewEl) this.elements.fleetOverviewEl.innerHTML = "";
			return;
		}

		if (setupNameInput) setupNameInput.classList.remove("hidden");
		if (this.elements.fleetListBtn) this.elements.fleetListBtn.classList.remove("hidden");
		if (this.elements.exportBtn) this.elements.exportBtn.classList.remove("hidden");
		if (this.elements.resetBtn) this.elements.resetBtn.classList.remove("hidden");
		if (fleetNameWrapper) fleetNameWrapper.classList.remove("no-fleet");

		if (crewPanel) crewPanel.style.display = "";
		if (fleetsH2) fleetsH2.style.display = "";
		if (topRow) topRow.style.display = "";
		if (noFleetMessage) noFleetMessage.style.display = "none";

		const activeSetup = this.state.data.setups[this.state.activeSetupId];
		if (!activeSetup) return;

		if (setupNameInput && document.activeElement !== setupNameInput) {
			setupNameInput.value = activeSetup.name || "";
		}

		const storedCrew = activeSetup.crew || {};
		const currentFleets = activeSetup.fleets || {};
		const dbUsers = this.state.data.users || {};
		const currentCrew = {};

		for (const uid in dbUsers) {
			const u = dbUsers[uid];
			if (!u.displayName) continue; 

			const existing = storedCrew[uid] || { ship: null, assigned: false, role: "", request: "" };
			currentCrew[uid] = {
				...existing,
				id: uid,
				name: u.displayName,
				isAccount: true
			};
		}

		for (const cid in storedCrew) {
			if (currentCrew[cid]) continue;

			currentCrew[cid] = {
				...storedCrew[cid],
				id: cid,
				isAccount: false
			};
		}

		const filter = this.elements.crewNameInput ? this.elements.crewNameInput.value.trim().toLowerCase() : "";
		const useFilter = filter.length > 0;

		const crewListEl = this.elements.crewListEl;
		if (crewListEl) {
			crewListEl.innerHTML = "";
			crewListEl.ondragover = e => e.preventDefault();
			crewListEl.ondrop = e => this.dropToCrewList(e);

			this.objToArray(currentCrew)
			.filter(c => !c.assigned)
			.filter(c => !useFilter || c.name.toLowerCase().includes(filter))
			.forEach(c => {
				const el = document.createElement("div");
				el.className = "crew-member";
				if (!c.isAccount) el.classList.add("manual-crew");
				el.draggable = true;

				let elDownTarget = null;
				el.addEventListener("mousedown", e => {
					elDownTarget = e.target;
					if (e.target.closest("input, button, .combobox, suggestions")) {
						el.draggable = false;
					}
				});
				window.addEventListener("mouseup", () => {
					el.draggable = true;
				});

				el.ondragstart = e => {
					if (elDownTarget && elDownTarget.closest("input, button, .combobox, suggestions")) {
						e.preventDefault();
						return;
					}
					e.stopPropagation();
					e.dataTransfer.setData("text/plain", c.id);
				};

				el.addEventListener("dragend", () => {
					elDownTarget = null;
					el.draggable = true;
				});

				const name = document.createElement("span");
				name.textContent = c.name;
				el.appendChild(name);

				if (!c.isAccount) {
					const delBtn = document.createElement("button");
					delBtn.className = "delete-btn";
					delBtn.title = "Mitglied löschen";
					delBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
					delBtn.onclick = () => this.deleteCrew(c.id);
					el.appendChild(delBtn);
				}

				const currentUser = firebase.auth().currentUser;
				if (c.isAccount && (!currentUser || currentUser.uid !== c.id)) {
					if (c.request) {
						const reqLabel = document.createElement("span");
						reqLabel.className = "input-label";
						reqLabel.textContent = "Wunsch:";

						const reqValue = document.createElement("span");
						reqValue.className = "output-label";
						reqValue.textContent = c.request;

						el.appendChild(reqLabel);
						el.appendChild(reqValue);
					}
					crewListEl.appendChild(el);
					return;
				}

				const reqLabel = document.createElement("span");
				reqLabel.className = "input-label";
				reqLabel.textContent = "Wunsch:";

				const reqInput = document.createElement("input");
				reqInput.className = "role-input";
				reqInput.value = c.request || "";
				reqInput.placeholder = "Wunsch...";

				reqInput.onfocus = () => this.state.activeRoleInputId = c.id;
				reqInput.onblur = () => {
					this.state.activeRoleInputId = null;
					this.render(); 
				};

				reqInput.oninput = e => {
					const val = e.target.value;
					this.db.ref(`/fleetplanner/setups/${this.state.activeSetupId}/crew/${c.id}/request`)
						.set(val)
						.then(() => {
							reqInput.classList.remove("error");
						})
						.catch(err => this.handleDbError(err, reqInput));
				};

				el.appendChild(reqLabel);
				el.appendChild(reqInput);
				crewListEl.appendChild(el);
			});
		}

		const fleetOverviewEl = this.elements.fleetOverviewEl;
		if (fleetOverviewEl) {
			fleetOverviewEl.innerHTML = "";

			const currentUser = firebase.auth().currentUser;
			const dbUser = currentUser ? this.state.data.users?.[currentUser.uid] : null;
			const hasFleetAccess = dbUser && dbUser.groups && (dbUser.groups.Admin || dbUser.groups.Fleet);

			this.objToArray(currentFleets).forEach(fleet => {
				const fb = document.createElement("div");
				fb.className = "fleet-block";

				fb.ondragover = e => {
					if (!e.dataTransfer.types.includes("fleet-ship")) return;
					e.preventDefault();
				};

				fb.ondrop = e => {
					const dataStr = e.dataTransfer.getData("fleet-ship");
					if (!dataStr) return;
					e.preventDefault();
            
					const data = JSON.parse(dataStr);
					this.moveShip(data.shipId, data.oldFleetId, fleet.id);
				};

				const header = document.createElement("div");
				header.className = "fleet-header";

				const fleetNameInput = document.createElement("input");
				fleetNameInput.className = "inline-name-input fleet-name-input";
				fleetNameInput.value = fleet.name || "";
				fleetNameInput.placeholder = "Flottenname...";

				if (!hasFleetAccess) {
					fleetNameInput.disabled = true;
				} else {
					fleetNameInput.onfocus = () => {
						this.state.activeFleetNameInputId = fleet.id;
					};
					fleetNameInput.onblur = () => {
						this.state.activeFleetNameInputId = null;
						this.render();
					};
					fleetNameInput.oninput = e => {
						this.updateFleetNameInline(fleet.id, e.target.value, fleetNameInput);
					};
				}

				const actionsDiv = document.createElement("div");
				actionsDiv.style.display = "flex";
				actionsDiv.style.gap = "4px";
				actionsDiv.style.alignItems = "center";

				const delBtn = document.createElement("button");
				delBtn.className = "delete-btn";
				delBtn.title = "Flotte löschen";
				delBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
				delBtn.onclick = () => this.deleteFleet(fleet.id);
				actionsDiv.appendChild(delBtn);

				header.appendChild(fleetNameInput);
				header.appendChild(actionsDiv);
				fb.appendChild(header);

				const row = document.createElement("div");
				row.className = "fleet-add-row";

				const comboboxDiv = document.createElement("div");
				comboboxDiv.className = "combobox";

				const shipInput = document.createElement("input");
				shipInput.type = "text";
				shipInput.placeholder = "Schiffsname...";
				shipInput.autocomplete = "off";
				shipInput.oninput = () => {
					shipInput.classList.remove("error");
				};

				const suggestionsDiv = document.createElement("div");
				suggestionsDiv.className = "suggestions";
				suggestionsDiv.hidden = true;

				comboboxDiv.appendChild(shipInput);
				comboboxDiv.appendChild(suggestionsDiv);

				// Autocomplete initialisieren
				setupAutocomplete(shipInput, suggestionsDiv, () => this.state.shipList || [], () => {
					shipInput.classList.remove("error");
				});

				const addBtn = document.createElement("button");
				addBtn.textContent = "+ Schiff";
				addBtn.onclick = () => this.addShip(fleet.id, shipInput);

				row.appendChild(comboboxDiv);
				row.appendChild(addBtn);
				fb.appendChild(row);

				const ships = fleet.ships || {};
				for (const sId in ships) {
					const ship = ships[sId];

					const sb = document.createElement("div");
					sb.className = "ship-block";
					sb.draggable = true;

					let sbDownTarget = null;
					sb.addEventListener("mousedown", e => {
						sbDownTarget = e.target;
						if (e.target.closest("input, button, .combobox, .suggestions")) {
							sb.draggable = false;
						}
					});
					window.addEventListener("mouseup", () => {
						sb.draggable = true;
					});

					sb.ondragstart = e => {
						if (sbDownTarget && sbDownTarget.closest("input, button, .combobox, .suggestions")) {
							e.preventDefault();
							return;
						}
						e.stopPropagation();
						e.dataTransfer.setData("fleet-ship", JSON.stringify({ shipId: ship.id, oldFleetId: fleet.id }));
					};

					sb.addEventListener("dragend", () => {
						sbDownTarget = null;
						sb.draggable = true;
					});

					const head = document.createElement("div");
					head.style.display = "flex";
					head.style.justifyContent = "space-between";
					head.style.alignItems = "center";
					head.style.gap = "8px";

					const shipNameInput = document.createElement("input");
					shipNameInput.className = "inline-name-input ship-name-input";
					shipNameInput.value = ship.name || "";
					shipNameInput.placeholder = "Schiffsname...";

					if (!hasFleetAccess) {
						shipNameInput.disabled = true;
					} else {
						shipNameInput.onfocus = () => {
							this.state.activeShipNameInputId = ship.id;
						};
						shipNameInput.onblur = () => {
							this.state.activeShipNameInputId = null;
							this.render();
						};
						shipNameInput.oninput = e => {
							this.updateShipNameInline(fleet.id, ship.id, e.target.value, shipNameInput);
						};
					}

					const shipActionsDiv = document.createElement("div");
					shipActionsDiv.style.display = "flex";
					shipActionsDiv.style.gap = "4px";
					shipActionsDiv.style.alignItems = "center";

					const delShipBtn = document.createElement("button");
					delShipBtn.className = "delete-btn";
					delShipBtn.title = "Schiff löschen";
					delShipBtn.innerHTML = '<span class="material-icons-outlined">delete</span>';
					delShipBtn.onclick = () => this.deleteShip(fleet.id, ship.id);
					shipActionsDiv.appendChild(delShipBtn);

					head.appendChild(shipNameInput);
					head.appendChild(shipActionsDiv);
					sb.appendChild(head);

					const dz = document.createElement("div");
					dz.className = "crew-dropzone";

					dz.ondragover = e => {
						if (e.dataTransfer.types.includes("fleet-ship")) return;
						e.preventDefault();
					};

					dz.ondrop = e => {
						if (e.dataTransfer.types.includes("fleet-ship")) return;
						e.preventDefault();
            
						const cid = e.dataTransfer.getData("text/plain");
						if (!cid) return;
						this.assignCrew(ship.id, fleet.id, cid);
					};

					const crewMap = ship.crew || {};
					for (const cid in crewMap) {
						const c = currentCrew[cid];
						if (!c) continue;

						const cm = document.createElement("div");
						cm.className = "crew-member";
						if (!c.isAccount) cm.classList.add("manual-crew");
						cm.draggable = true;

						let cmDownTarget = null;
						cm.addEventListener("mousedown", e => {
							cmDownTarget = e.target;
							if (e.target.closest("input, button, .combobox, suggestions")) {
								cm.draggable = false;
							}
						});
						window.addEventListener("mouseup", () => {
							cm.draggable = true;
						});

						cm.ondragstart = e => {
							if (cmDownTarget && cmDownTarget.closest("input, button, .combobox, suggestions")) {
								e.preventDefault();
								return;
							}
							e.stopPropagation();
							e.dataTransfer.setData("text/plain", c.id);
						};

						cm.addEventListener("dragend", () => {
							cmDownTarget = null;
							cm.draggable = true;
						});
						cm.onclick = e => {
							if (e.ctrlKey) {
								this.unassignCrew(c.id);
							}
						};

						const nameSpan = document.createElement("span");
						nameSpan.style.display = "inline-flex";
						nameSpan.style.alignItems = "center";
						nameSpan.style.gap = "6px";
						nameSpan.style.minWidth = "0";
						nameSpan.style.overflow = "hidden";
						nameSpan.style.textOverflow = "ellipsis";
						nameSpan.style.whiteSpace = "nowrap";

						const textNode = document.createElement("span");
						textNode.textContent = c.name;
						textNode.style.overflow = "hidden";
						textNode.style.textOverflow = "ellipsis";
						textNode.style.whiteSpace = "nowrap";
						textNode.style.minWidth = "0";
						nameSpan.appendChild(textNode);

						if (hasFleetAccess) {
							const leaderBtn = document.createElement("button");
							leaderBtn.className = "inline-leader-btn";
							const normalCrownSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/></svg>';
							const strikeCrownSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

							if (c.leader) {
								leaderBtn.classList.add("is-leader");
								leaderBtn.title = "Leader-Rolle entfernen";
								leaderBtn.innerHTML = normalCrownSvg;
								leaderBtn.onmouseenter = () => {
									leaderBtn.innerHTML = strikeCrownSvg;
								};
								leaderBtn.onmouseleave = () => {
									leaderBtn.innerHTML = normalCrownSvg;
								};
							} else {
								leaderBtn.title = "Als Leader bestimmen";
								leaderBtn.innerHTML = normalCrownSvg;
							}

							leaderBtn.onclick = () => {
								const newState = !c.leader;
								this.db.ref(`/fleetplanner/setups/${this.state.activeSetupId}/crew/${c.id}/leader`)
									.set(newState ? true : null)
									.then(() => {
										this.safeRender();
									})
									.catch(err => this.handleDbError(err, leaderBtn));
							};

							nameSpan.appendChild(leaderBtn);
						} else {
							if (c.leader) {
								const leaderBadge = document.createElement("span");
								leaderBadge.className = "leader-badge";
								leaderBadge.title = "Flotten-Leader";
								leaderBadge.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"/><path d="M5 20h14"/></svg>';
								nameSpan.appendChild(leaderBadge);
							}
						}

						const roleLabel = document.createElement("span");
						roleLabel.className = "input-label";
						roleLabel.textContent = "Rolle:";
						if (!c.role || c.role.trim() === "") {
							roleLabel.style.display = "none";
						}

						const role = document.createElement("input");
						role.className = "role-input";
						role.value = c.role || "";
						role.placeholder = "Rolle...";

						role.onfocus = () => this.state.activeRoleInputId = c.id;
						role.onblur = () => {
							this.state.activeRoleInputId = null;
							this.render(); 
						};

						role.oninput = e => {
							const val = e.target.value;
							this.db.ref(`/fleetplanner/setups/${this.state.activeSetupId}/crew/${c.id}/role`)
								.set(val)
								.then(() => {
									role.classList.remove("error");
								})
								.catch(err => this.handleDbError(err, role));
						};

						cm.appendChild(nameSpan);
						cm.appendChild(roleLabel);
						cm.appendChild(role);

						dz.appendChild(cm);
					}

					sb.appendChild(dz);
					fb.appendChild(sb);
				}

				fleetOverviewEl.appendChild(fb);
			});
		}
	},

	dropToCrewList: function(e) {
		if (e.dataTransfer.types.includes("fleet-ship")) return;
		e.preventDefault();
		const cid = e.dataTransfer.getData("text/plain");
		if (!cid) return;
		this.unassignCrew(cid);
	},

	deleteCrew: function(cid) {
		if (!this.state.activeSetupId) return;
		if (this.state.data.users && this.state.data.users[cid]) return; 

		const basePath = `/fleetplanner/setups/${this.state.activeSetupId}`;
		const updates = {};
		updates[`${basePath}/crew/${cid}`] = null;
		updates[`${basePath}/updatedAt`] = new Date().toISOString();

		const fleets = this.state.data.setups[this.state.activeSetupId].fleets || {};
		for (const fId in fleets) {
			const ships = fleets[fId].ships || {};
			for (const sId in ships) {
				if (!ships[sId].crew || !ships[sId].crew[cid]) continue;
				updates[`${basePath}/fleets/${fId}/ships/${sId}/crew/${cid}`] = null;
			}
		}

		this.db.ref().update(updates).catch(err => this.handleDbError(err));
	},

	resetAll: function() {
		if (!this.state.activeSetupId) return;

		const activeSetup = this.state.data.setups[this.state.activeSetupId];
		if (!activeSetup) return;

		const user = firebase.auth().currentUser;
		let creatorName = "Unbekannt";
		if (user) {
			const dbUser = this.state.data.users?.[user.uid];
			creatorName = dbUser?.displayName || user.displayName || user.email || "Unbekannt";
		}

		this.db.ref(`/fleetplanner/setups/${this.state.activeSetupId}`).set({
			id: this.state.activeSetupId,
			name: activeSetup.name || "Neue Flotte",
			createdAt: activeSetup.createdAt || new Date().toISOString(),
			creatorName: creatorName,
			updatedAt: new Date().toISOString(),
			crew: {},
			fleets: {}
		}).catch(err => this.handleDbError(err));
	},

	exportData: function() {
		if (!this.state.activeSetupId) return;
    
		const activeSetup = this.state.data.setups[this.state.activeSetupId];
		if (!activeSetup) return;

		const blob = new Blob([JSON.stringify(activeSetup, null, 2)], { type: "application/json" });
		const a = document.createElement("a");
		a.href = URL.createObjectURL(blob);
		a.download = `${activeSetup.name || 'aufstellung'}-export.json`;
		a.click();
	},

	importData: function() {
		const inp = document.createElement("input");
		inp.type = "file";
		inp.accept = "application/json";

		inp.onchange = e => {
			const file = e.target.files[0];
			if (!file) return;

			const reader = new FileReader();

			reader.onload = () => {
				const json = JSON.parse(reader.result);
				if (!json) return;

				const id = crypto.randomUUID();
				const newSetup = {
					id: id,
					name: json.name ? `${json.name} (Importiert)` : "Importierte Aufstellung",
					fleets: {},
					crew: {}
				};

				if (json.fleets && !Array.isArray(json.fleets)) newSetup.fleets = json.fleets;
				if (json.crew && !Array.isArray(json.crew)) newSetup.crew = json.crew;

				if (Array.isArray(json.crew)) {
					json.crew.forEach(c => newSetup.crew[c.id] = c);
				}

				if (Array.isArray(json.fleets)) {
					json.fleets.forEach(f => {
						const sMap = {};
						if (f.ships) {
							f.ships.forEach(s => {
								const cMap = {};
								if (s.crew) s.crew.forEach(cid => cMap[cid] = true);
								sMap[s.id] = { id: s.id, name: s.name, crew: cMap };
							});
						}
						newSetup.fleets[f.id] = { id: f.id, name: f.name, ships: sMap };
					});
				}

				if (json.setups) {
					const keys = Object.keys(json.setups);
					if (keys.length > 0) {
						const firstSetup = json.setups[keys[0]];
						newSetup.name = firstSetup.name ? `${firstSetup.name} (Importiert)` : newSetup.name;
						if (firstSetup.fleets) newSetup.fleets = firstSetup.fleets;
						if (firstSetup.crew) newSetup.crew = firstSetup.crew;
					}
				}

				this.db.ref(`/fleetplanner/setups/${id}`).set(newSetup).then(() => {
					this.switchSetup(id);
				}).catch(err => this.handleDbError(err));
			};

			reader.readAsText(file);
		};

		inp.click();
	}
};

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

function applyRoleRestrictions(userData) {
	if (!userData) return;
	if (!userData.groups) return;

	const hasAccess = userData.groups.Fleet || userData.groups.Admin;

	if (hasAccess) {
		document.body.classList.remove('restricted-mode');
		document.querySelectorAll('input').forEach(inp => inp.disabled = false);
		return;
	}

	document.body.classList.add('restricted-mode');
	document.querySelectorAll('input').forEach(inp => inp.disabled = true);
}

function initPresence(user, userData) {
	if (!firebase.database) return;

	const presenceRef = firebase.database().ref("fleetplanner/presence");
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

	app.state.currentUserId = user.uid;

	presenceRef.on("value", (snap) => {
		const presenceUsers = snap.val() || {};
		app.state.presenceUsers = presenceUsers;
		app.state.presenceLoaded = true;
		app.evaluatePendingUrlSetup();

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
	return s.replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c] || c)); 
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
	
	const redirectUrl = `https://deltafleet-webapp.web.app/?redirect=${encodeURIComponent(window.location.href)}`;

	if (!user) {
		window.location.href = redirectUrl;
		return;
	}

	const userRef = firebase.database().ref("users/" + user.uid);

	userRef.once("value").then(snap => {
		const userData = snap.exists() ? snap.val() : {};

		if (!userData.displayName || userData.displayName.trim() === "") {
			window.location.href = redirectUrl;
			return;
		}

		applyRoleRestrictions(userData);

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

function normalizeText(s) {
    if(!s) return '';
    return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function setupAutocomplete(input, listContainer, datalistSource, onCommit) {
    let matches = [];
    let focusedIndex = -1;
    
    // Holt zur Laufzeit immer das aktuelle Array ab (egal ob Array oder Getter)
    const getDatalist = () => typeof datalistSource === 'function' ? datalistSource() : datalistSource;

    const closeList = () => {
        matches = [];
        focusedIndex = -1;
        listContainer.hidden = true;
    };
    const renderList = () => {
        listContainer.innerHTML = '';
        if(matches.length == 0) { listContainer.hidden = true; return; }
        listContainer.hidden = false;
        const q = input.value.trim();
        const nQ = normalizeText(q);
        let selectedEl = null;
        
        matches.forEach((m, idx) => {
            const div = document.createElement('div');
            div.className = 'suggestion';
            const isSelected = (idx === focusedIndex);
            div.setAttribute('aria-selected', isSelected.toString());
            
            const nRaw = normalizeText(m);
            const start = nRaw.indexOf(nQ);
            if(start >= 0 && q) {
                div.innerHTML = `${m.slice(0, start)}<mark>${m.slice(start, start + q.length)}</mark>${m.slice(start + q.length)}`;
            } else {
                div.textContent = m;
            }
            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                input.value = m;
                closeList();
                if(onCommit) onCommit(m);
            });
            listContainer.appendChild(div);
            
            if (isSelected) {
                selectedEl = div;
            }
        });

        if (selectedEl) {
            selectedEl.scrollIntoView({ block: 'nearest' });
        }
    };
    const updateMatches = () => {
        const datalist = getDatalist() || [];
        const q = input.value.trim();
        const nQ = normalizeText(q);
        matches = nQ ? datalist.filter(o => normalizeText(o).includes(nQ)).slice(0, 50) : datalist.slice(0, 50);
        focusedIndex = matches.length ? 0 : -1;
        renderList();
    };
    input.addEventListener('input', updateMatches);
    input.addEventListener('focus', updateMatches);
    input.addEventListener('blur', () => { if(onCommit) onCommit(input.value); setTimeout(closeList, 150); });
    input.addEventListener('keydown', (ev) => {
        if(listContainer.hidden) return;
        if(ev.key === 'ArrowDown') {
            focusedIndex = Math.min(matches.length - 1, focusedIndex + 1);
            renderList(); ev.preventDefault();
        } else if(ev.key === 'ArrowUp') {
            focusedIndex = Math.max(0, focusedIndex - 1);
            renderList(); ev.preventDefault();
        } else if(ev.key === 'Enter') {
            if(focusedIndex >= 0 && matches[focusedIndex]) {
                input.value = matches[focusedIndex];
                if(onCommit) onCommit(input.value);
                closeList();
                ev.preventDefault();
            }
        } else if(ev.key === 'Tab') {
            if (focusedIndex >= 0 && matches.length > 0) {
                input.value = matches[focusedIndex];
                if(onCommit) onCommit(input.value);
                closeList();
                ev.preventDefault();
            }
        }
    });
}

const clearCrewNameBtn = document.getElementById("clearCrewNameBtn");
const crewNameInput = document.getElementById("crewName");
if (crewNameInput && clearCrewNameBtn) {
	const handleInputChange = (e) => {
		if (e.target.value && !clearCrewNameBtn.classList.contains("clear-input-touched")) {
			clearCrewNameBtn.classList.add("clear-input-touched");
		} else if (!e.target.value && clearCrewNameBtn.classList.contains("clear-input-touched")) {
			clearCrewNameBtn.classList.remove("clear-input-touched");
		}
	};
	crewNameInput.addEventListener("input", handleInputChange);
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
			firebase.database().ref("fleetplanner/presence/" + currentUser.uid).remove().catch(() => {});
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
		if (!app.state.activeSetupId) return;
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
		app.resetAll();
		closeModal();
	});
})();

(function initDeleteSetupModal() {
	const modal = document.getElementById("deleteSetupModal");
	const confirmBtn = document.getElementById("confirmDeleteSetupBtn");
	const cancelBtn = document.getElementById("cancelDeleteSetupBtn");

	if (!modal || !confirmBtn || !cancelBtn) return;

	function closeModal() {
		modal.classList.add("hidden");
		app.state.setupToDeleteId = null;
	}

	cancelBtn.addEventListener("click", closeModal);

	modal.addEventListener("click", (e) => {
		if (e.target !== modal) return;
		closeModal();
	});

	confirmBtn.addEventListener("click", () => {
		if (!app.state.setupToDeleteId) {
			closeModal();
			return;
		}

		app.db.ref(`/fleetplanner/setups/${app.state.setupToDeleteId}`).set(null)
			.catch(err => app.handleDbError(err));
		closeModal();
	});

	document.addEventListener("keydown", (e) => {
		if (e.key !== "Enter") return;
		if (modal.classList.contains("hidden")) return;

		e.preventDefault();
		e.stopPropagation();
		confirmBtn.click();
	});
})();

(function initSwitchSetupModal() {
	const modal = document.getElementById("switchSetupModal");
	const confirmBtn = document.getElementById("confirmSwitchSetupBtn");
	const cancelBtn = document.getElementById("cancelSwitchSetupBtn");

	if (!modal || !confirmBtn || !cancelBtn) return;

	function closeModal() {
		modal.classList.add("hidden");
		if (app.state.activeSetupId) {
			app.syncUrlWithSetupId(app.state.activeSetupId);
		}
		app.state.pendingUrlSetupId = null;
	}

	cancelBtn.addEventListener("click", closeModal);

	modal.addEventListener("click", (e) => {
		if (e.target !== modal) return;
		closeModal();
	});

	confirmBtn.addEventListener("click", () => {
		const targetId = app.state.pendingUrlSetupId;
		modal.classList.add("hidden");
		app.state.pendingUrlSetupId = null;
		if (targetId) {
			app.switchSetup(targetId);
		}
	});
})();