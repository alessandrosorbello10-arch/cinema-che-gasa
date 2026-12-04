const currentYear =
	new Date().getFullYear();

const currentYearElement =
	document.getElementById("currentYear");

if (currentYearElement) {
	currentYearElement.textContent =
		currentYear;
}


const accountArea =
	document.getElementById("accountArea");


async function updateAccountArea() {

	if (!accountArea) {
		return;
	}

	try {

		const {
			data: { user }
		} = await supabaseClient.auth.getUser();

		const isInsidePagine =
			window.location.pathname.includes(
				"/pagine/"
			);

		const pagesPath =
			isInsidePagine
				? ""
				: "pagine/";

		if (!user) {
			return;
		}

		const {
			data: profile,
			error
		} = await supabaseClient
			.from("profiles")
			.select("email, role")
			.eq("id", user.id)
			.maybeSingle();

		if (error) {
			console.error(
				"Errore recupero profilo:",
				error
			);
		}

		const email =
			profile?.email ||
			user.email ||
			"Account";

		const role =
			profile?.role ||
			"user";

		accountArea.innerHTML = `
			<div class="dropdown">

				<button
					class="btn btn-outline-light dropdown-toggle"
					type="button"
					data-bs-toggle="dropdown"
					aria-expanded="false"
				>
					<i class="bi bi-person-circle"></i>
					${email}
				</button>

				<ul class="dropdown-menu dropdown-menu-end">

					<li>
						<a
							class="dropdown-item"
							href="${pagesPath}account.html"
						>
							<i class="bi bi-person"></i>
							Il mio account
						</a>
					</li>

					<li>
						<a
							class="dropdown-item"
							href="${pagesPath}salvati.html"
						>
							<i class="bi bi-bookmark-fill"></i>
							Film salvati
						</a>
					</li>

					${role === "admin" ? `
						<li>
							<hr class="dropdown-divider">
						</li>

						<li>
							<a
								class="dropdown-item"
								href="${pagesPath}admin.html"
							>
								<i class="bi bi-shield-lock"></i>
								Pannello Admin
							</a>
						</li>
					` : ""}

					<li>
						<hr class="dropdown-divider">
					</li>

					<li>
						<button
							id="logoutButton"
							class="dropdown-item text-danger"
							type="button"
						>
							<i class="bi bi-box-arrow-right"></i>
							Esci
						</button>
					</li>

				</ul>

			</div>
		`;

		const logoutButton =
			document.getElementById(
				"logoutButton"
			);

		if (logoutButton) {

			logoutButton.addEventListener(
				"click",
				async () => {

					logoutButton.disabled =
						true;

					const {
						error
					} =
						await supabaseClient
							.auth.signOut();

					if (error) {

						console.error(
							"Errore logout:",
							error
						);

						logoutButton.disabled =
							false;

						return;
					}

					window.location.reload();
				}
			);
		}

	} catch (error) {

		console.error(
			"Errore caricamento account:",
			error
		);
	}
}


updateAccountArea();


const requestForm =
	document.getElementById(
		"requestForm"
	);

const requestMessage =
	document.getElementById(
		"requestMessage"
	);

const requestButton =
	document.getElementById(
		"requestButton"
	);


if (requestForm) {

	requestForm.addEventListener(
		"submit",
		async (event) => {

			event.preventDefault();

			const originalButton =
				requestButton.innerHTML;

			requestButton.disabled =
				true;

			requestButton.innerHTML = `
				<span
					class="spinner-border spinner-border-sm"
				></span>
				Invio...
			`;

			requestMessage.textContent =
				"";

			requestMessage.className =
				"";

			try {

				const formData =
					new FormData(
						requestForm
					);

				const response =
					await fetch(
						"https://api.web3forms.com/submit",
						{
							method: "POST",
							headers: {
								Accept:
									"application/json"
							},
							body: formData
						}
					);

				const result =
					await response.json();

				if (result.success) {

					requestMessage.textContent =
						"✓ Richiesta inviata correttamente!";

					requestMessage.className =
						"request-message success";

					requestForm.reset();

				} else {

					requestMessage.textContent =
						result.message ||
						"Non è stato possibile inviare la richiesta.";

					requestMessage.className =
						"request-message error";
				}

			} catch (error) {

				console.error(
					"Errore richiesta film:",
					error
				);

				requestMessage.textContent =
					"Errore di connessione. Riprova tra poco.";

				requestMessage.className =
					"request-message error";
			}

			requestButton.disabled =
				false;

			requestButton.innerHTML =
				originalButton;
		}
	);
}


// Conta i film di ogni genere e scrive il numero sotto ogni ciak.
;(async function () {
	const contatori = document.querySelectorAll("[data-count]");

	// nelle pagine senza ciak non fa nulla
	if (!contatori.length) {
		return;
	}

	// Legge i generi da "generi" o, se vuoto, da "genre".
	// Se il sito ha gia' getGeneriFilm, usa quella.
	function generiDi(film) {
		if (typeof getGeneriFilm === "function") {
			return getGeneriFilm(film);
		}

		let valore = film.generi?.length ? film.generi : film.genre;

		if (typeof valore === "string" && valore.trim().startsWith("[")) {
			try {
				valore = JSON.parse(valore);
			} catch (error) {
				// testo normale: si divide qui sotto
			}
		}

		const lista = Array.isArray(valore)
			? valore
			: String(valore || "").split(/[,;|\/]/);

		return lista.map(g => String(g).trim()).filter(Boolean);
	}

	try {
		const totali = {};
		const BLOCCO = 500;

		for (let inizio = 0; ; inizio += BLOCCO) {
			const { data, error } = await supabaseClient
				.from("films")
				.select("id,genre,generi")
				.order("id", { ascending: true })
				.range(inizio, inizio + BLOCCO - 1);

			if (error) {
				throw error;
			}

			data.forEach(film => {
				// il Set evita di contare due volte lo stesso film
				new Set(generiDi(film).map(g => g.toLowerCase())).forEach(g => {
					totali[g] = (totali[g] || 0) + 1;
				});
			});

			if (data.length < BLOCCO) {
				break;
			}
		}

		contatori.forEach(el => {
			el.textContent = totali[el.dataset.count.toLowerCase()] || 0;
		});
	} catch (error) {
		// in caso di errore restano i trattini
		console.error("Errore conteggio generi:", error);
	}
})();


// "Torna ai film" riporta al catalogo con gli stessi filtri.
const backToCatalog =
	document.querySelector('.back-button[href="film.html"]');

if (backToCatalog) {
	try {
		backToCatalog.href =
			"film.html" + (sessionStorage.getItem("filtriFilm") || "");
	} catch (error) {
		// memoria del browser non disponibile: resta il link normale
	}
}