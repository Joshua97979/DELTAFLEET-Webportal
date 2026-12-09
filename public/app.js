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

let redirectUrl = null;

function extractRedirectToken() {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get("redirect");

    if (!token) return;

    redirectUrl = token;
}

function executeRedirect() {
    if (!redirectUrl) return;
    
    window.location.href = redirectUrl;
}

extractRedirectToken();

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

const loginOverlay = {
	init: function() {
        const emailInput = document.getElementById("emailInput");
		const pwInput = document.getElementById("pwInput");
		const togglePw = document.getElementById("togglePw");
		const form = document.getElementById("loginForm");
		const pwError = document.getElementById("pwError");
		
        if (!togglePw || !form || !pwInput || !pwError || !emailInput) return;
		
        const clearErrors = () => {
            emailInput.classList.remove("error");
            pwInput.classList.remove("error");
            pwError.classList.remove("show");
        };

        emailInput.addEventListener("input", clearErrors);
        pwInput.addEventListener("input", clearErrors);

		togglePw.onclick = () => {
			const isPassword = pwInput.type === "password";
			pwInput.type = isPassword ? "text" : "password";
			togglePw.textContent = isPassword ? "visibility_off" : "visibility";
		};
		
		form.addEventListener("submit", (e) => {
			e.preventDefault();
            clearErrors();
			
            if (!emailInput.value) {
                this.showError("Bitte Benutzername eingeben", emailInput, pwError);
                emailInput.focus();
                return;
            }

			if (!pwInput.value) {
				this.showError("Bitte Passwort eingeben", pwInput, pwError);
				pwInput.focus();
				return;
			}
            
			firebase.auth()
				.signInWithEmailAndPassword(emailInput.value, pwInput.value)
				.catch((error) => {
                    emailInput.classList.add("error");
                    let msg = "Falsche Zugangsdaten";
                    if (error.code === "auth/too-many-requests") {
                        msg = "Zu viele Fehlversuche. Bitte warten";
                    } else if (error.code === "auth/user-disabled") {
                        msg = "Dieser Account wurde deaktiviert";
						this.showError(msg, emailInput, pwError);
						return;
                    }
                    this.showError(msg, pwInput, pwError);
                });
		})
	},

	showError: function(message, inputElement, errorElement) {
		inputElement.classList.add("error");
		errorElement.textContent = message;
		errorElement.classList.add("show");

		errorElement.classList.remove("shake");
		void errorElement.offsetWidth;
		errorElement.classList.add("shake");
	}
};

function showLogin(show) {
    const panels = document.getElementsByClassName("panel");
    const loginPanels = document.getElementsByClassName("loginPanel");
	const topButtons = document.getElementsByClassName("top-buttons");
	
    if (show) {
        for (const panel of panels) {
            panel.classList.add("hidden");
        }
        for (const panel of loginPanels) {
            panel.classList.remove("hidden");
        }
		for (const buttons of topButtons) {
			buttons.classList.add("hidden");
		}
        return;
    }
    
    for (const panel of panels) {
        panel.classList.remove("hidden");
    }
    for (const panel of loginPanels) {
        panel.classList.add("hidden");
    }
	for (const buttons of topButtons) {
		buttons.classList.remove("hidden");
	}
}

const displayNameModal = {
	init: function(uid) {
		const modal = document.getElementById("displayNameModal");
		const input = document.getElementById("modalDisplayNameInput");
		const saveBtn = document.getElementById("saveDisplayNameBtn");
		const errorText = document.getElementById("modalDisplayNameError");

		if (!modal || !input || !saveBtn || !errorText) return;

		modal.classList.remove("hidden");
		input.value = "";
		input.focus();

		input.addEventListener("input", () => {
			input.classList.remove("error");
			errorText.classList.remove("show");
		});

		saveBtn.onclick = () => {
			const trimmedName = input.value.trim();
			
			if (!trimmedName) {
				input.classList.add("error");
				errorText.textContent = "Bitte Anzeigename eingeben";
				errorText.classList.add("show");
				errorText.classList.remove("shake");
				void errorText.offsetWidth; 
				errorText.classList.add("shake");
				return;
			}

			firebase.database().ref("users/" + uid).update({
				displayName: trimmedName
			}).then(() => {
				modal.classList.add("hidden");
				executeRedirect();
			}).catch(err => {
				console.error("Update fehlgeschlagen:", err);
				if (err.code === "PERMISSION_DENIED" || err.message?.includes("PERMISSION_DENIED")) {
					alert("Der Anzeigename ist zu lang oder ungültig.");
				} else {
					input.classList.add("error");
					errorText.textContent = "Ein Fehler ist aufgetreten. Bitte prüfen Sie Ihre Eingabe.";
					errorText.classList.add("show");
					errorText.classList.remove("shake");
					void errorText.offsetWidth; 
					errorText.classList.add("shake");
				}
			});
		};
	}
};

function showSpinner(show) {
    const spinnerContainer = document.getElementById("loadingSpinnerContainer");
    const welcomeContent = document.getElementById("welcomeContent");
    
    if (!spinnerContainer || !welcomeContent) return;
    
    if (show) {
        spinnerContainer.classList.remove("hidden");
        welcomeContent.classList.add("hidden");
        return;
    }
    
    spinnerContainer.classList.add("hidden");
    welcomeContent.classList.remove("hidden");
}

function showSpinner(show) {
    const spinnerContainer = document.getElementById("loadingSpinnerContainer");
    const welcomeContent = document.getElementById("welcomeContent");
    
    if (!spinnerContainer || !welcomeContent) return;
    
    if (show) {
        spinnerContainer.classList.remove("hidden");
        welcomeContent.classList.add("hidden");
        return;
    }
    
    spinnerContainer.classList.add("hidden");
    welcomeContent.classList.remove("hidden");
}

function handleAuth(user) {
	if (!user && window.location.protocol === "file:") {
		if (confirm("Möchtest du dich jetzt über die local-auth.js anmelden?")) {
			const script = document.createElement('script');
			script.src = 'local-auth.js'; //Pfad ohne "../"
			document.head.appendChild(script);
		}
		//kein Return in der Startseite.
    }
	
	if (!user) {
		showLogin(true);
		if (loginOverlay.initialized) return;
		
		loginOverlay.init();
		loginOverlay.initialized = true;
		return;
	}
	
	showLogin(false);
	showSpinner(true);
	
	const userRef = firebase.database().ref("users/" + user.uid);
	
	userRef.once("value").then(snap => {
		const userData = snap.exists() ? snap.val() : {};
		
		const updateData = {
			loginname: user.displayName || user.email || "-",
			createdAt: user.metadata?.creationTime || "-",
			lastLogin: user.metadata?.lastSignInTime || "-"
		};
		
		if (!userData.groups) {
			updateData.groups = { User: true };
		}
		
		userRef.update(updateData).then(() => {
			if (!userData.displayName || userData.displayName.trim() === "") {
				displayNameModal.init(user.uid);
				return; 
			}
			
			if (redirectUrl) {
				executeRedirect();
				return;
			}
			
			showSpinner(false);
		}).catch(err => {
			console.error("Datenbank-Update fehlgeschlagen:", err);
			showSpinner(false);
			if (err.code === "PERMISSION_DENIED" || err.message?.includes("PERMISSION_DENIED")) {
				showLogin(true);
				const pwError = document.getElementById("pwError");
				const emailInput = document.getElementById("emailInput");
				if (pwError && emailInput) {
					loginOverlay.showError("Ein Berechtigungsfehler ist aufgetreten. Bitte versuchen Sie es später erneut.", emailInput, pwError);
				}
			}
		});
		
	}).catch(err => {
		console.error("Datenbank-Abruf fehlgeschlagen:", err);
		showSpinner(false);
	});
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
        firebase.auth().signOut().catch(error => console.error("Logout fehlgeschlagen:", error));
        closeModal();
    });
})();