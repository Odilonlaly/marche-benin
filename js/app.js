/* ==========================================
   MARCHÉ BÉNIN - INSCRIPTION
========================================== */

const formulaireInscription = document.getElementById("inscription-form");

if (formulaireInscription) {

    formulaireInscription.addEventListener("submit", async (event) => {

        event.preventDefault();

        const nom = document.getElementById("nom").value.trim();
        const telephone = document.getElementById("telephone").value.trim();
        const email = document.getElementById("email").value.trim();
        const profil = document.getElementById("profil").value;
        const departement = document.getElementById("departement").value.trim();
        const commune = document.getElementById("commune").value.trim();
        const village = document.getElementById("village").value.trim();
        const motDePasse = document.getElementById("mot-de-passe").value;
        const confirmation = document.getElementById("confirmation").value;

        const bouton = formulaireInscription.querySelector(".submit-btn");

        if (motDePasse !== confirmation) {
            alert("Les deux mots de passe ne correspondent pas.");
            return;
        }

        if (motDePasse.length < 8) {
            alert("Le mot de passe doit contenir au moins 8 caractères.");
            return;
        }

        // Destination selon le profil
        const destinations = {
            producteur: "tableau-producteur.html",
            commercant: "tableau-commercant.html",
            acheteur: "tableau-acheteur.html",
            transporteur: "tableau-conducteur.html"
        };

        try {

            bouton.disabled = true;
            bouton.textContent = "Création du compte...";

            const { data, error } = await supabaseClient.auth.signUp({

                email: email,
                password: motDePasse,

                options: {
                    data: {
                        full_name: nom,
                        phone: telephone,
                        profile: profil,
                        departement: departement,
                        commune: commune,
                        village: village
                    }
                }

            });

            if (error) {
                throw error;
            }

            // Vérifier la création de la session
            if (!data.session || !data.user) {
                throw new Error(
                    "Le compte a été créé, mais aucune session n'a été ouverte."
                );
            }

            alert("Bienvenue sur Marché Bénin ! Votre compte est créé.");

            // Redirection vers l'espace correspondant
            window.location.href = destinations[profil];

        } catch (error) {

            console.error("Erreur d'inscription :", error);

            alert("Impossible de créer le compte : " + error.message);

        } finally {

            bouton.disabled = false;
            bouton.textContent = "Créer mon compte";

        }

    });

}
// ==========================================
// AFFICHER / MASQUER LES MOTS DE PASSE
// ==========================================

document.querySelectorAll(".toggle-password").forEach(bouton => {

    bouton.addEventListener("click", () => {

        const champ = document.getElementById(bouton.dataset.target);
        const icone = bouton.querySelector("i");

        if (champ.type === "password") {
            champ.type = "text";
            icone.classList.replace("fa-eye", "fa-eye-slash");
            bouton.setAttribute("aria-label", "Masquer le mot de passe");
        } else {
            champ.type = "password";
            icone.classList.replace("fa-eye-slash", "fa-eye");
            bouton.setAttribute("aria-label", "Afficher le mot de passe");
        }

    });

});
/* ==========================================
   AFFICHER / MASQUER LE MOT DE PASSE
========================================== */

document.querySelectorAll(".toggle-password").forEach((bouton) => {

    bouton.addEventListener("click", () => {

        const cible = bouton.dataset.target;
        const champ = document.getElementById(cible);
        const icone = bouton.querySelector("i");

        if (!champ || !icone) return;

        if (champ.type === "password") {
            champ.type = "text";
            icone.classList.remove("fa-eye");
            icone.classList.add("fa-eye-slash");
            bouton.setAttribute("aria-label", "Masquer le mot de passe");
        } else {
            champ.type = "password";
            icone.classList.remove("fa-eye-slash");
            icone.classList.add("fa-eye");
            bouton.setAttribute("aria-label", "Afficher le mot de passe");
        }

    });

});
