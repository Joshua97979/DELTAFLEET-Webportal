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
    data: { users: {} },
    uid: null,
    isAdmin: false
  },

  init: function(uid, isAdmin) {
    this.db = firebase.database();
    this.cacheElements();
    this.startListeners(uid, isAdmin);
  },

  cacheElements: function() {
    const el = id => document.getElementById(id);
    this.elements.userListEl = el("userList");
  },

  startListeners: function(uid, isAdmin) {
    this.state.uid = uid;
    this.state.isAdmin = isAdmin;
    
    this.db.ref("/users").off();
    this.db.ref("/users/" + uid).off();

    if (!isAdmin) {
        this.db.ref("/users/" + uid).on("value", snap => {
            const v = snap.val();
            if (!v) return;
            
            const oldUsers = this.state.data.users || {};
            this.state.data.users = {};
            this.state.data.users[uid] = v;
            this.render(oldUsers);
        });
        return;
    }

    this.db.ref("/users").on("value", snap => {
        const v = snap.val() || {};
        const oldUsers = this.state.data.users || {};
        this.state.data.users = v;
        this.render(oldUsers);
    });
  },

  render: function(oldUsers = {}) {
    if (!this.elements.userListEl) return;

    const users = this.state.data.users;
    if (!users) return;

    const userIds = Object.keys(users);
    if (userIds.length === 0) {
        this.elements.userListEl.innerHTML = "<div style='text-align:center; color:rgba(255,255,255,0.5);'>Keine Benutzer gefunden.</div>";
        return;
    }

    // "Keine Benutzer"-Meldung entfernen, falls vorhanden
    const emptyMsg = this.elements.userListEl.querySelector("div[style*='text-align:center']");
    if (emptyMsg) emptyMsg.remove();

    userIds.forEach(uid => {
        const user = users[uid];
        if (!user) return;

        const loginname = escapeHtml(user.loginname || user.displayName || user.email || "-");
        const displayName = escapeHtml(user.displayName || "");
        const createdAt = escapeHtml(user.createdAt || "-");
        const lastLogin = escapeHtml(user.lastLogin || user.lastSignInTime || "-");
        const groups = user.groups || { User: true };
        const cbDisabled = !this.state.isAdmin ? "disabled" : "";
        const isCurrentUser = uid === this.state.uid;

        // Prüfen, ob die Karte bereits im DOM existiert
        let card = this.elements.userListEl.querySelector(`.user-card[data-original-uid="${uid}"]`);

        if (!card) {
            // UID-Feld: Für Admins als Input-Feld, für normale Benutzer als Text
            const uidContent = this.state.isAdmin 
                ? `<div style="position: relative; width: 100%;">
                       <input type="text" data-uid-input="${uid}" value="${escapeHtml(uid)}" placeholder="UID" style="width: 100%; box-sizing: border-box;">
                       <div class="error-text">UID ungültig</div>
                   </div>`
                : escapeHtml(uid);

            card = document.createElement("div");
            card.className = "user-card";
            card.setAttribute("data-original-uid", uid); // Speichert die echte Original-UID als Referenz

            card.innerHTML = `
                <div class="user-info">
                    <span class="user-label">UID</span>
                    ${uidContent}
                </div>
                <div class="user-info">
                    <span class="user-label">Anmeldename</span>
                    ${loginname}
                </div>
                <div class="user-info">
                    <span class="user-label">Anzeigename</span>
                    <div style="position: relative; width: 100%;">
                        <input type="text" data-uid="${uid}" value="${displayName}" placeholder="Anzeigename" style="width: 100%; box-sizing: border-box;">
                        <div class="error-text">Bitte Anzeigename eingeben</div>
                    </div>
                </div>
                <div class="user-info">
                    <span class="user-label">Gruppen</span>
                    <div class="checkbox-group" data-uid="${uid}">
                        <label><input type="checkbox" value="User" checked disabled> User</label>
                        <label><input type="checkbox" value="Admin" ${groups.Admin ? 'checked' : ''} ${cbDisabled}> Admin</label>
                        <label><input type="checkbox" value="Fleet" ${groups.Fleet ? 'checked' : ''} ${cbDisabled}> Fleet</label>
                        <label><input type="checkbox" value="Recon" ${groups.Recon ? 'checked' : ''} ${cbDisabled}> Recon</label>
                    </div>
                </div>
                <div class="user-info">
                    <span class="user-label">Erstellung</span>
                    ${createdAt}
                </div>
                <div class="user-info">
                    <span class="user-label">Letzte Anmeldung</span>
                    ${lastLogin}
                </div>
                <div class="user-info user-actions">
					${isCurrentUser 
						? '<button id="changepwBtn">Passwort ändern</button>' 
						: (this.state.isAdmin ? '<button class="delete-user-btn" data-uid="' + uid + '" title="Benutzer löschen"><span class="material-icons-outlined">delete</span></button>': '')}
				</div>
            `;
            
            this.elements.userListEl.appendChild(card);
        } else {
            // Karte existiert bereits: Prüfen auf lokale Änderungen (.is-changed) und Remote-Änderungen
            const isChanged = card.classList.contains("is-changed");
            const oldUser = oldUsers[uid];
            const remoteChanged = !oldUser || JSON.stringify(oldUser) !== JSON.stringify(user);

            // Wenn keine lokalen Änderungen vorliegen ODER sich die Daten auf dem Server geändert haben:
            if (!isChanged || remoteChanged) {
                const input = card.querySelector(`input[data-uid="${uid}"]`);
                if (input) {
                    if (remoteChanged || document.activeElement !== input) {
                        input.value = user.displayName || "";
                    }
                }

                if (this.state.isAdmin) {
                    const groupContainer = card.querySelector(`.checkbox-group[data-uid="${uid}"]`);
                    if (groupContainer) {
                        const checkboxes = groupContainer.querySelectorAll('input[type="checkbox"]');
                        checkboxes.forEach(cb => {
                            if (cb.value === "User") return;
                            cb.checked = !!groups[cb.value];
                        });
                    }
                }

                // Statistiken aktualisieren
                const infoDivs = card.querySelectorAll(".user-info");
                if (infoDivs[4]) infoDivs[4].innerHTML = `<span class="user-label">Erstellung</span>${createdAt}`;
                if (infoDivs[5]) infoDivs[5].innerHTML = `<span class="user-label">Letzte Anmeldung</span>${lastLogin}`;

                if (remoteChanged && isChanged) {
                    card.classList.remove("is-changed");
                }
            }
        }
    });

    // Nicht mehr vorhandene Karten entfernen
    const existingCards = this.elements.userListEl.querySelectorAll(".user-card");
    existingCards.forEach(card => {
        const input = card.querySelector("input[data-uid]");
        const uid = input?.getAttribute("data-uid");
        if (uid && !users[uid]) {
            card.remove();
        }
    });

    // Speicher-Button Sichtbarkeit aktualisieren
    const saveBtn = document.getElementById("saveBtn");
    if (saveBtn) {
        const changedCards = this.elements.userListEl.querySelectorAll(".user-card.is-changed");
        if (changedCards.length > 0) {
            saveBtn.classList.remove("hidden");
        } else {
            saveBtn.classList.add("hidden");
        }
    }
  }
};

(function initSave() {
	const saveBtn = document.getElementById("saveBtn");
	const userListEl = document.getElementById("userList");

	if (!saveBtn || !userListEl) return;

	function updateSaveButtonVisibility() {
		const changedCards = userListEl.querySelectorAll(".user-card.is-changed");
		if (changedCards.length > 0) {
			saveBtn.classList.remove("hidden");
			return;
		}
		saveBtn.classList.add("hidden");
	}

	function checkCardChanges(card) {
		const originalUid = card.getAttribute("data-original-uid");
		if (!originalUid) return;

		const originalUser = app.state.data.users[originalUid];
		if (!originalUser) return;

		let hasChanged = false;

		if (app.state.isAdmin) {
			const uidInput = card.querySelector("input[data-uid-input]");
			if (uidInput && uidInput.value.trim() !== originalUid) {
				hasChanged = true;
			}
		}

		const input = card.querySelector("input[data-uid]");
		if (input) {
			const currentVal = input.value.trim();
			const originalVal = originalUser.displayName || "";
			if (currentVal !== originalVal) {
				hasChanged = true;
			}
		}

		if (app.state.isAdmin) {
			const groupContainer = card.querySelector(".checkbox-group");
			if (groupContainer) {
				const checkboxes = groupContainer.querySelectorAll('input[type="checkbox"]');
				const originalGroups = originalUser.groups || { User: true };

				checkboxes.forEach(cb => {
					const isCheckedOriginal = !!originalGroups[cb.value];
					if (cb.checked !== isCheckedOriginal) {
						hasChanged = true;
					}
				});
			}
		}

		if (hasChanged) {
			card.classList.add("is-changed");
		} else {
			card.classList.remove("is-changed");
		}

		updateSaveButtonVisibility();
	}

	userListEl.addEventListener("input", (e) => {
		const card = e.target.closest(".user-card");
		if (!card) return;

		checkCardChanges(card);

		if (!e.target.matches("input[data-uid]")) return;

		e.target.classList.remove("error");

		const container = e.target.closest(".user-info");
		if (!container) return;

		const errorEl = container.querySelector(".error-text");
		if (!errorEl) return;

		errorEl.classList.remove("show");
	});

	userListEl.addEventListener("change", (e) => {
		const card = e.target.closest(".user-card");
		if (!card) return;

		checkCardChanges(card);
	});

	saveBtn.addEventListener("click", () => {
		if (!app.db || !app.elements.userListEl) return;

		const cards = app.elements.userListEl.querySelectorAll(".user-card");
		if (cards.length === 0) return;

		const updates = {};
		let hasError = false;

		const targetUids = new Set();
		const existingDatabaseUids = Object.keys(app.state.data.users);

		cards.forEach(card => {
			const originalUid = card.getAttribute("data-original-uid");
			if (!originalUid) return;

			const originalUser = app.state.data.users[originalUid];
			if (!originalUser) return;

			let targetUid = originalUid;

			if (app.state.isAdmin) {
				const uidInput = card.querySelector("input[data-uid-input]");
				if (uidInput) {
					targetUid = uidInput.value.trim();
					const uidContainer = uidInput.closest(".user-info");
					const uidErrorEl = uidContainer ? uidContainer.querySelector(".error-text") : null;

					if (!targetUid) {
						uidInput.classList.add("error");
						if (uidErrorEl) {
							uidErrorEl.textContent = "UID darf nicht leer sein";
							uidErrorEl.classList.add("show");
						}
						hasError = true;
						return;
					}

					if (targetUid !== originalUid && (existingDatabaseUids.includes(targetUid) || targetUids.has(targetUid))) {
						uidInput.classList.add("error");
						if (uidErrorEl) {
							uidErrorEl.textContent = "UID bereits vergeben";
							uidErrorEl.classList.add("show");
						}
						hasError = true;
						return;
					}

					if (uidErrorEl) uidErrorEl.classList.remove("show");
					uidInput.classList.remove("error");
				}
			}

			targetUids.add(targetUid);

			const nameInput = card.querySelector("input[data-uid]");
			if (!nameInput) return;

			const trimmedName = nameInput.value.trim();
			nameInput.value = trimmedName;

			const nameContainer = nameInput.closest(".user-info");
			const nameErrorEl = nameContainer ? nameContainer.querySelector(".error-text") : null;

			if (!app.state.isAdmin && !trimmedName) {
				nameInput.classList.add("error");
				if (nameErrorEl) {
					nameErrorEl.textContent = "Bitte Anzeigename eingeben";
					nameErrorEl.classList.add("show");
				}
				hasError = true;
				return;
			}

			if (nameErrorEl) nameErrorEl.classList.remove("show");
			nameInput.classList.remove("error");

			const newGroups = { User: true };
			if (app.state.isAdmin) {
				const groupContainer = card.querySelector(".checkbox-group");
				if (groupContainer) {
					const checkboxes = groupContainer.querySelectorAll('input[type="checkbox"]');
					checkboxes.forEach(cb => {
						if (cb.value === "User") return;
						if (cb.checked) {
							newGroups[cb.value] = true;
						}
					});
				}
			} else if (originalUser.groups) {
				Object.assign(newGroups, originalUser.groups);
			}

			const updatedUserData = {
				loginname: originalUser.loginname || originalUser.displayName || originalUser.email || "-",
				displayName: trimmedName,
				groups: newGroups,
				createdAt: originalUser.createdAt || "-",
				lastLogin: originalUser.lastLogin || originalUser.lastSignInTime || "-"
			};

			if (targetUid !== originalUid) {
				updates[`users/${targetUid}`] = updatedUserData;
				updates[`users/${originalUid}`] = null;
				return;
			}

			updates[`users/${originalUid}/displayName`] = trimmedName;
			if (app.state.isAdmin) {
				updates[`users/${originalUid}/groups`] = newGroups;
			}
		});

		if (hasError || Object.keys(updates).length === 0) return;

		app.db.ref().update(updates)
			.catch(err => {
				console.error("Speichern fehlgeschlagen:", err);
				if (err.code === "PERMISSION_DENIED" || err.message.includes("Permission denied")) {
					alert("Speichern fehlgeschlagen: Eine Validierungsregel oder Berechtigung in der Datenbank wurde verletzt (z. B. ungültige Länge oder unzulässige Zeichen).");
					return;
				}
				alert("Speichern fehlgeschlagen: " + err.message);
			});
	});
})();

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
    if (menu.classList.contains("show")) {
        hideMenu();
        return;
    }
    showMenu();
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
    if (btn.contains(e.target)) return;
    hideMenu();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideMenu();
  });
})();

const changePasswordModal = {
    init: function() {
        const modal = document.getElementById("changePasswordModal");
        const oldPwInput = document.getElementById("oldPwInput");
        const newPwInput = document.getElementById("newPwInput");
        const confirmPwInput = document.getElementById("confirmPwInput");
        const saveBtn = document.getElementById("saveChangePwBtn");
        const cancelBtn = document.getElementById("cancelChangePwBtn");
        const errorText = document.getElementById("changePwError");

        if (!modal || !oldPwInput || !newPwInput || !confirmPwInput || !saveBtn || !cancelBtn || !errorText) return;

        this.modal = modal;
        this.oldPwInput = oldPwInput;
        this.newPwInput = newPwInput;
        this.confirmPwInput = confirmPwInput;
        this.errorText = errorText;

        const clearErrors = () => this.clearErrors();
        oldPwInput.addEventListener("input", clearErrors);
        newPwInput.addEventListener("input", clearErrors);
        confirmPwInput.addEventListener("input", clearErrors);

        cancelBtn.addEventListener("click", () => this.close());

        let downTarget = null;
		this.modal.addEventListener("mousedown", (e) => {
			downTarget = e.target;
		});

		this.modal.addEventListener("click", (e) => {
			if (e.target !== this.modal || downTarget !== this.modal) return;
			this.close();
		});

        saveBtn.addEventListener("click", () => this.submit());
    },

    open: function() {
        if (!this.modal) this.init();
        if (!this.modal) return;

        this.oldPwInput.value = "";
        this.newPwInput.value = "";
        this.confirmPwInput.value = "";
        this.clearErrors();
        
        this.modal.classList.remove("hidden");
        this.oldPwInput.focus();
    },

    close: function() {
        if (!this.modal) return;
        this.modal.classList.add("hidden");
    },

    clearErrors: function() {
        this.oldPwInput.classList.remove("error");
        this.newPwInput.classList.remove("error");
        this.confirmPwInput.classList.remove("error");
        this.errorText.classList.remove("show");
    },

    showError: function(msg, targetInput) {
        if (targetInput) targetInput.classList.add("error");
        this.errorText.textContent = msg;
        this.errorText.classList.add("show");
        this.errorText.classList.remove("shake");
        void this.errorText.offsetWidth;
        this.errorText.classList.add("shake");
    },

    submit: function() {
        const oldPw = this.oldPwInput.value;
        const newPw = this.newPwInput.value;
        const confirmPw = this.confirmPwInput.value;

        this.clearErrors();

        if (!oldPw) {
            this.showError("Bitte altes Passwort eingeben", this.oldPwInput);
            return;
        }

        if (!newPw) {
            this.showError("Bitte neues Passwort eingeben", this.newPwInput);
            return;
        }

        if (newPw !== confirmPw) {
            this.showError("Die neuen Passwörter stimmen nicht überein", this.confirmPwInput);
            return;
        }

        const user = firebase.auth().currentUser;
        if (!user || !user.email) {
            this.showError("Kein angemeldeter Benutzer gefunden", this.oldPwInput);
            return;
        }

        const credential = firebase.auth.EmailAuthProvider.credential(user.email, oldPw);

        user.reauthenticateWithCredential(credential)
            .then(() => user.updatePassword(newPw))
            .then(() => {
                this.close();
            })
            .catch(err => {
                if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
                    this.showError("Altes Passwort ist falsch", this.oldPwInput);
                    return;
                }
                this.showError("Fehler: " + err.message, this.newPwInput);
            });
    }
};

function initPresence(user, userData) {
    if (!firebase.database) return;

    const presenceRef = firebase.database().ref("benutzerverwaltung/presence");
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

		initPresence(user, userData);

        const panels = document.getElementsByClassName("panel");
        for (const panel of panels) {
            panel.classList.remove("hidden");
        }
        
        const topButtons = document.getElementsByClassName("top-buttons");
        for (const buttons of topButtons) {
            buttons.classList.remove("hidden");
        }

        const groups = userData.groups || { User: true };
        const isAdmin = groups.Admin === true;
		
        const addUserBtn = document.getElementById("addUserBtn");
        if (addUserBtn) {
            if (isAdmin) {
                addUserBtn.classList.remove("hidden");
            } else {
                addUserBtn.classList.add("hidden");
            }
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
        
        if (app.initialized) {
            app.startListeners(user.uid, isAdmin);
            return;
        }
        
        app.init(user.uid, isAdmin);
        app.initialized = true;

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
            firebase.database().ref("benutzerverwaltung/presence/" + currentUser.uid).remove().catch(() => {});
        }
        firebase.auth().signOut().catch(error => console.error("Logout fehlgeschlagen:", error));
        closeModal();
    });
})();

(function initChangePwListener() {
    const userList = document.getElementById("userList");
    if (!userList) return;

    userList.addEventListener("click", (e) => {
        if (!e.target || e.target.id !== "changepwBtn") return;
        changePasswordModal.open();
    });
})();

const addUserModal = {
    init: function() {
		const modal = document.getElementById("addUserModal");
		const emailInput = document.getElementById("addEmailInput");
		const pwInput = document.getElementById("addPwInput");
		const displayNameInput = document.getElementById("addDisplayNameInput");
		const saveBtn = document.getElementById("saveAddUserBtn");
		const cancelBtn = document.getElementById("cancelAddUserBtn");
		const closeTopBtn = document.getElementById("btnCloseAddUserTop");
		const errorText = document.getElementById("addUserError");

		if (!modal || !emailInput || !pwInput || !displayNameInput || !saveBtn || !cancelBtn || !errorText) return;

		this.modal = modal;
		this.emailInput = emailInput;
		this.pwInput = pwInput;
		this.displayNameInput = displayNameInput;
		this.errorText = errorText;

		const clearErrors = () => this.clearErrors();
		emailInput.addEventListener("input", clearErrors);
		pwInput.addEventListener("input", clearErrors);

		cancelBtn.addEventListener("click", () => this.close());
		if (closeTopBtn) {
			closeTopBtn.addEventListener("click", () => this.close());
		}

		let downTarget = null;
		this.modal.addEventListener("mousedown", (e) => {
			downTarget = e.target;
		});

		this.modal.addEventListener("click", (e) => {
			if (e.target !== this.modal || downTarget !== this.modal) return;
			this.close();
		});

		saveBtn.addEventListener("click", () => this.submit());
	},

    open: function() {
        if (!this.modal) this.init();
        if (!this.modal) return;

        this.emailInput.value = "";
        this.pwInput.value = "";
        this.displayNameInput.value = "";
        
        const checkboxes = document.querySelectorAll("#addGroupCheckboxes input[type='checkbox']");
        checkboxes.forEach(cb => {
            if (cb.value !== "User") cb.checked = false;
        });

        this.clearErrors();
        this.modal.classList.remove("hidden");
        this.emailInput.focus();
    },

    close: function() {
        if (!this.modal) return;
        this.modal.classList.add("hidden");
    },

    clearErrors: function() {
        this.emailInput.classList.remove("error");
        this.pwInput.classList.remove("error");
        this.displayNameInput.classList.remove("error");
        this.errorText.classList.remove("show");
    },

    showError: function(msg, targetInput) {
        if (targetInput) targetInput.classList.add("error");
        this.errorText.textContent = msg;
        this.errorText.classList.add("show");
        this.errorText.classList.remove("shake");
        void this.errorText.offsetWidth;
        this.errorText.classList.add("shake");
    },

    submit: function() {
        // E-Mail-Adresse einlesen, Leerzeichen entfernen und in Kleinbuchstaben umwandeln
        const email = this.emailInput.value.trim().toLowerCase();
        const password = this.pwInput.value;
        const displayName = this.displayNameInput.value.trim();

        this.clearErrors();

        if (!email) {
            this.showError("Bitte E-Mail-Adresse eingeben", this.emailInput);
            return;
        }

        if (!password || password.length < 6) {
            this.showError("Passwort muss mindestens 6 Zeichen lang sein", this.pwInput);
            return;
        }

        const groups = { User: true };
        const checkboxes = document.querySelectorAll("#addGroupCheckboxes input[type='checkbox']");
        checkboxes.forEach(cb => {
            if (cb.value !== "User" && cb.checked) {
                groups[cb.value] = true;
            }
        });

        let secondaryApp = firebase.apps.find(app => app.name === "secondaryAuthApp");
        if (!secondaryApp) {
            secondaryApp = firebase.initializeApp(firebaseConfig, "secondaryAuthApp");
        }
        const secondaryAuth = secondaryApp.auth();

        secondaryAuth.createUserWithEmailAndPassword(email, password)
            .then((userCredential) => {
                const newUser = userCredential.user;
                const uid = newUser.uid;

                const userData = {
                    loginname: email,
                    displayName: displayName,
                    email: email,
                    groups: groups,
                    createdAt: newUser.metadata?.creationTime || new Date().toUTCString(),
                    lastLogin: "-"
                };

                return firebase.database().ref("users/" + uid).set(userData)
                    .then(() => {
                        return secondaryAuth.signOut();
                    });
            })
            .then(() => {
                this.close();
            })
            .catch(err => {
                secondaryAuth.signOut().catch(() => {});
                if (err.code === "auth/email-already-in-use") {
                    this.showError("Diese E-Mail-Adresse ist bereits vergeben", this.emailInput);
                    return;
                }
                if (err.code === "auth/invalid-email") {
                    this.showError("Ungültige E-Mail-Adresse", this.emailInput);
                    return;
                }
                if (err.code === "PERMISSION_DENIED" || err.message.includes("Permission denied")) {
                    alert("Speichern fehlgeschlagen: Eine Validierungsregel oder Berechtigung in der Datenbank wurde verletzt (z. B. ungültige Länge oder unzulässige Zeichen).");
                    return;
                }
                this.showError("Fehler beim Erstellen: " + err.message, this.emailInput);
            });
    }
};

(function initAddUserBtnListener() {
    const addUserBtn = document.getElementById("addUserBtn");
    if (!addUserBtn) return;

    addUserBtn.addEventListener("click", () => {
        addUserModal.open();
    });
})();

const deleteUserModal = {
    targetUid: null,

    init: function() {
        const modal = document.getElementById("deleteUserModal");
        const confirmBtn = document.getElementById("confirmDeleteUserBtn");
        const cancelBtn = document.getElementById("cancelDeleteUserBtn");
        const errorText = document.getElementById("deleteUserError");

        if (!modal || !confirmBtn || !cancelBtn) return;

        this.modal = modal;
        this.confirmBtn = confirmBtn;
        this.cancelBtn = cancelBtn;
        this.errorText = errorText;

        cancelBtn.addEventListener("click", () => this.close());

        let downTarget = null;
		modal.addEventListener("mousedown", (e) => {
			downTarget = e.target;
		});

		modal.addEventListener("click", (e) => {
			if (e.target !== modal || downTarget !== modal) return;
			this.close();
		});

        confirmBtn.addEventListener("click", () => this.submit());
    },

    open: function(uid) {
        if (!this.modal) this.init();
        if (!this.modal) return;

        this.targetUid = uid;
        if (this.errorText) this.errorText.classList.remove("show");
        this.modal.classList.remove("hidden");
    },

    close: function() {
        if (!this.modal) return;
        this.modal.classList.add("hidden");
        this.targetUid = null;
    },

    submit: function() {
        if (!this.targetUid || !app.db) return;

        app.db.ref("users/" + this.targetUid).remove()
            .then(() => {
                this.close();
            })
            .catch(err => {
                if (!this.errorText) return;
                this.errorText.textContent = "Fehler beim Löschen: " + err.message;
                this.errorText.classList.add("show");
            });
    }
};

(function initDeleteUserListener() {
    const userList = document.getElementById("userList");
    if (!userList) return;

    userList.addEventListener("click", (e) => {
        const btn = e.target.closest(".delete-user-btn");
        if (!btn) return;
        const uid = btn.getAttribute("data-uid");
        if (!uid) return;
        deleteUserModal.open(uid);
    });
})();