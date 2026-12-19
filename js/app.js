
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
        const motDePasse = document.getElementById("mot-de-passe").value;
        const confirmation = document.getElementById("confirmation").value;

        const bouton = formulaireInscription.querySelector(".submit-btn");

        if (motDePasse.length < 8) {
            alert("Le mot de passe doit contenir au moins 8 caractères.");
            return;
        }

        if (motDePasse !== confirmation) {
            alert("Les deux mots de passe ne correspondent pas.");
            return;
        }

        try {

            bouton.disabled = true;
            bouton.textContent = "Création du compte...";

            const { data, error } = await supabaseClient.auth.signUp({

                email: email,
                password: motDePasse,

                options: {
                    data: {
                        full_name: nom,
                        phone: telephone
                    }
                }

            });

            if (error) throw error;

            if (!data.session || !data.user) {
                throw new Error("Aucune session ouverte. Vérifiez la configuration de Supabase.");
            }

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
   AFFICHER / MASQUER LES MOTS DE PASSE
========================================== */

document.querySelectorAll(".toggle-password").forEach((bouton) => {

    bouton.addEventListener("click", () => {

        const champ = document.getElementById(bouton.dataset.target);
        const icone = bouton.querySelector("i");

        if (!champ || !icone) return;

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
