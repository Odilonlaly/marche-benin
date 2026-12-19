
/* ==========================================
   MARCHÉ BÉNIN
   INSCRIPTION ET GESTION DU MOT DE PASSE
========================================== */


/* ==========================================
   1. INSCRIPTION D'UN UTILISATEUR
========================================== */

const formulaireInscription = document.getElementById("inscription-form");

if (formulaireInscription) {

    formulaireInscription.addEventListener("submit", async (event) => {

        event.preventDefault();

        // Récupération des informations
        const nom = document.getElementById("nom").value.trim();
        const telephone = document.getElementById("telephone").value.trim();
        const email = document.getElementById("email").value.trim();
        const profil = document.getElementById("profil").value;
        const departement = document.getElementById("departement").value.trim();
        const commune = document.getElementById("commune").value.trim();
        const village = document.getElementById("village").value.trim();
        const motDePasse = document.getElementById("mot-de-passe").value;

        const bouton = formulaireInscription.querySelector(".submit-btn");

        // Vérification du mot de passe
        if (motDePasse.length < 8) {
            alert("Le mot de passe doit contenir au moins 8 caractères.");
            return;
        }

        // Vérification du profil
        if (!profil) {
            alert("Veuillez choisir votre type de profil.");
            return;
        }

        try {

            bouton.disabled = true;
            bouton.textContent = "Création du compte...";

            // Création du compte Supabase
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

            // Vérification de la session
            if (!data.session || !data.user) {
                throw new Error(
                    "Le compte a été créé, mais aucune session n'a été ouverte. Vérifiez la confirmation e-mail dans Supabase."
                );
            }

            alert("Bienvenue sur Marché Bénin ! Votre compte est créé.");

            // Redirection vers le profil commun
            window.location.href = "profil.html";

        } catch (error) {

            console.error("Erreur d'inscription :", error);

            alert("Impossible de créer le compte : " + error.message);

        } finally {

            bouton.disabled = false;
            bouton.textContent = "Créer mon compte";

        }

    });

}


/* ==========================================
   2. AFFICHER / MASQUER LE MOT DE PASSE
========================================== */

document.querySelectorAll(".toggle-password").forEach((bouton) => {

    bouton.addEventListener("click", () => {

        const cible = bouton.dataset.target;
        const champ = document.getElementById(cible);
        const icone = bouton.querySelector("i");

        if (!champ || !icone) return;

        if (champ.type === "password") {

            // Afficher le mot de passe
            champ.type = "text";

            icone.classList.remove("fa-eye");
            icone.classList.add("fa-eye-slash");

            bouton.setAttribute(
                "aria-label",
                "Masquer le mot de passe"
            );

        } else {

            // Masquer le mot de passe
            champ.type = "password";

            icone.classList.remove("fa-eye-slash");
            icone.classList.add("fa-eye");

            bouton.setAttribute(
                "aria-label",
                "Afficher le mot de passe"
            );

        }

    });

});

