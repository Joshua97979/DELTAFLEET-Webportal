/**
 * Automatischer Test-Login für die lokale Entwicklung (ausschließlich via file://).
 *
 * Wird dynamisch in jeder handleAuth-Funktion aufgerufen (Startseite sowie alle Unterseiten),
 * sobald das file://-Protokoll aktiv ist. Umgeht den zentralen Login-Redirect der Live-Umgebung,
 * damit direkt lokal getestet werden kann, ohne jedes Mal neu deployen zu müssen.
 *
 * WICHTIG: Diese Datei ist in der firebase.json unter "ignore" eingetragen und
 * gelangt dadurch niemals auf den Live-Server (Firebase).
 */

(function () {
	const isLocal = window.location.protocol === "file:";
	console.info("local-auth.js gestartet!");

	if (!isLocal) {
		return;
	}
	
	const email = prompt("E-Mail-Adresse eingeben:");
	const password = prompt("Passwort eingeben:");

	firebase.auth().signInWithEmailAndPassword(email, password)
		.then(() => console.info("Lokalmodus aktiv: Angemeldet als", email))
		.catch(err => console.error("Automatisches Test-Login fehlgeschlagen:", err.message));
})();