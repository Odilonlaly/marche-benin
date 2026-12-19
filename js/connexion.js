
// ==========================================
// MARCHÉ BÉNIN - CONNEXION DES UTILISATEURS
// ==========================================

const formulaireConnexion = document.getElementById("connexion-form");

if (formulaireConnexion) {

    formulaireConnexion.addEventListener("submit", async (event) => {

        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const motDePasse = document.getElementById("mot-de-passe").value;

        const bouton = formulaireConnexion.querySelector(".submit-btn");

        try {

            bouton.disabled = true;
            bouton.textContent = "Connexion en cours...";

            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: motDePasse
            });

            if (error) {
                throw error;
            }

            alert("Connexion réussie ! Bienvenue sur Marché Bénin.");

            // Redirection après connexion
            window.location.href = "profil.html";

        } catch (error) {

            console.error("Erreur de connexion :", error);

            if (error.message === "Invalid login credentials") {
                alert("Adresse e-mail ou mot de passe incorrect.");
            } else if (error.message === "Email not confirmed") {
                alert("Veuillez d'abord confirmer votre adresse e-mail.");
            } else {
                alert("Erreur de connexion : " + error.message);
            }

        } finally {

            bouton.disabled = false;
            bouton.textContent = "Se connecter";

        }

    });

}
