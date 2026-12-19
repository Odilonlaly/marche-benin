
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

            // 1. Connexion à Supabase
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: motDePasse
            });

            if (error) {
                throw error;
            }

            const utilisateur = data.user;

            // 2. Récupération du profil et du statut du compte
            const { data: profil, error: erreurProfil } = await supabaseClient
                .from("profiles")
                .select("account_status")
                .eq("id", utilisateur.id)
                .maybeSingle();

            if (erreurProfil) {
                throw erreurProfil;
            }

            // 3. Un compte suspendu doit accéder à son profil
            if (profil && profil.account_status === "suspended") {
                window.location.href = "profil.html";
                return;
            }

            // 4. Récupération du domaine et du statut de vérification
            const { data: demande, error: erreurDemande } = await supabaseClient
                .from("verification_requests")
                .select("domain, status")
                .eq("user_id", utilisateur.id)
                .maybeSingle();

            if (erreurDemande) {
                throw erreurDemande;
            }

            // 5. Si aucune demande n'existe, accès au profil
            if (!demande) {
                window.location.href = "profil.html";
                return;
            }

            // 6. Redirection selon le domaine et la validation
            if (demande.status === "verified") {

                switch (demande.domain) {

                    case "producteur":
                        window.location.href = "tableau-producteur.html";
                        break;

                    case "commercant":
                        window.location.href = "tableau-commercant.html";
                        break;

                    case "acheteur":
                        window.location.href = "tableau-acheteur.html";
                        break;

                    case "conducteur":
                        window.location.href = "tableau-conducteur.html";
                        break;

                    default:
                        window.location.href = "profil.html";
                }

            } else {

                // Demande en attente ou rejetée
                window.location.href = "profil.html";

            }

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
