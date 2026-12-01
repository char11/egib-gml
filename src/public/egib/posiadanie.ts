import { egbFeatures, htmlIDs } from "./features";
import { EGB_RodzajPrawa, EGB_RodzajWladania } from "./udzialy";

type PosiadanieKind = "JRG" | "JRB" | "JRL";

type PosiadanieNieruchomosc = {
	featureId: string;
	nazwa: string;
};

type PosiadanieRow = {
	kind: PosiadanieKind;
	udzialFeatureId: string;
	prawo: string;
	licznik: string;
	mianownik: string;
	przedmiotFeatureId: string;
	przedmiotNazwa: string;
	nieruchomosciLabel: string;
	nieruchomosci: PosiadanieNieruchomosc[];
};

const kindOrder: { [key in PosiadanieKind]: number } = {
	JRG: 0,
	JRB: 1,
	JRL: 2,
};

function getPosiadanieRows(id: string) {
	const rows: PosiadanieRow[] = [];

	for (const obj of egbFeatures.udzialyWeWlasnosci.values()) {
		if (obj.podmiotUdzialuWlasnosci?._attributes?.href !== id) {
			continue;
		}
		const przedmiot = obj.przedmiotUdzialuWlasnosci?._attributes?.href;
		if (!przedmiot) {
			continue;
		}
		const row = getPosiadanieRow(
			htmlIDs.iUdzialWeWlasnosci + obj._attributes.id,
			przedmiot,
			getPrawo(obj.rodzajPrawa, EGB_RodzajPrawa),
			obj.licznikUlamkaOkreslajacegoWartoscUdzialu,
			obj.mianownikUlamkaOkreslajacegoWartoscUdzialu,
		);
		if (row) {
			rows.push(row);
		}
	}

	for (const obj of egbFeatures.udzialyWeWladaniu.values()) {
		if (obj.podmiotUdzialuWeWladaniu?._attributes?.href !== id) {
			continue;
		}
		const przedmiot = obj.przedmiotUdzialuWladania?._attributes?.href;
		if (!przedmiot) {
			continue;
		}
		const row = getPosiadanieRow(
			htmlIDs.iUdzialWeWladaniu + obj._attributes.id,
			przedmiot,
			getPrawo(obj.rodzajWladania, EGB_RodzajWladania),
			obj.licznikUlamkaOkreslajacegoWartoscUdzialu,
			obj.mianownikUlamkaOkreslajacegoWartoscUdzialu,
		);
		if (row) {
			rows.push(row);
		}
	}

	rows.sort(
		(a, b) =>
			kindOrder[a.kind] - kindOrder[b.kind] ||
			a.przedmiotNazwa.localeCompare(b.przedmiotNazwa, "pl") ||
			a.prawo.localeCompare(b.prawo, "pl"),
	);

	return rows;
}

function getPosiadanieRow(
	udzialFeatureId: string,
	przedmiot: string,
	prawo: string,
	licznik: string | undefined,
	mianownik: string | undefined,
): PosiadanieRow | null {
	const jrg = egbFeatures.jednostkiRejestroweGruntow.get(przedmiot);
	if (jrg) {
		return {
			kind: "JRG",
			udzialFeatureId: udzialFeatureId,
			prawo: prawo,
			licznik: licznik ?? "",
			mianownik: mianownik ?? "",
			przedmiotFeatureId: htmlIDs.iJednostkaRejestrowaGruntow + jrg._attributes.id,
			przedmiotNazwa: jrg.idJednostkiRejestrowej ?? "",
			nieruchomosciLabel: "Działki:",
			nieruchomosci: getDzialki(przedmiot),
		};
	}

	const jrb = egbFeatures.jednostkiRejestroweBudynkow.get(przedmiot);
	if (jrb) {
		return {
			kind: "JRB",
			udzialFeatureId: udzialFeatureId,
			prawo: prawo,
			licznik: licznik ?? "",
			mianownik: mianownik ?? "",
			przedmiotFeatureId: htmlIDs.iJednostkaRejestrowaBudynkow + jrb._attributes.id,
			przedmiotNazwa: jrb.idJednostkiRejestrowej ?? "",
			nieruchomosciLabel: "Budynki:",
			nieruchomosci: getBudynki(przedmiot),
		};
	}

	const jrl = egbFeatures.jednostkiRejestroweLokali.get(przedmiot);
	if (jrl) {
		return {
			kind: "JRL",
			udzialFeatureId: udzialFeatureId,
			prawo: prawo,
			licznik: licznik ?? "",
			mianownik: mianownik ?? "",
			przedmiotFeatureId: htmlIDs.iJednostkaRejestrowaLokali + jrl._attributes.id,
			przedmiotNazwa: jrl.idJednostkiRejestrowej ?? "",
			nieruchomosciLabel: "Lokale:",
			nieruchomosci: getLokale(przedmiot),
		};
	}

	return null;
}

function getPrawo(kod: string | undefined, slownik: { [key: string]: string }) {
	if (!kod) {
		return "";
	}
	return slownik[kod] ?? "";
}

function getDzialki(id: string) {
	const ret: PosiadanieNieruchomosc[] = [];
	for (const obj of egbFeatures.dzialkiEwidencyjne.values()) {
		if (obj.JRG2?._attributes?.href === id && obj.idDzialki) {
			ret.push({
				featureId: htmlIDs.iDzialkaEwidencyjna + obj._attributes.id,
				nazwa: obj.idDzialki,
			});
		}
	}
	return sortUniqueNieruchomosci(ret);
}

function getBudynki(id: string) {
	const ret: PosiadanieNieruchomosc[] = [];
	for (const obj of egbFeatures.budynki.values()) {
		if (obj.JRBdlaBudynku?._attributes?.href === id && obj.idBudynku) {
			ret.push({
				featureId: htmlIDs.iBudynek + obj._attributes.id,
				nazwa: obj.idBudynku,
			});
		}
	}
	return sortUniqueNieruchomosci(ret);
}

function getLokale(id: string) {
	const ret: PosiadanieNieruchomosc[] = [];
	for (const obj of egbFeatures.lokaleSamodzielne.values()) {
		if (obj.JRdlaLokalu?._attributes?.href === id && obj.idLokalu) {
			ret.push({
				featureId: htmlIDs.iLokalSamodzielny + obj._attributes.id,
				nazwa: obj.idLokalu,
			});
		}
	}
	return sortUniqueNieruchomosci(ret);
}

function sortUniqueNieruchomosci(items: PosiadanieNieruchomosc[]) {
	const unique = new Map<string, PosiadanieNieruchomosc>();
	for (const item of items) {
		unique.set(item.nazwa, item);
	}
	return [...unique.values()].sort((a, b) => a.nazwa.localeCompare(b.nazwa, "pl"));
}

function getUdzialHtml(row: PosiadanieRow) {
	if (row.licznik && row.mianownik) {
		return "<sup>" + row.licznik + "</sup>/<sub>" + row.mianownik + "</sub>";
	}
	return '<span class="error-inline">Brak wielkości udziału</span>';
}

function getPosiadanieHtml(rows: PosiadanieRow[]) {
	if (rows.length === 0) {
		return '<div class="error">Brak posiadania</div>';
	}

	let ret = '<div class="item-bold">Posiadanie:</div>';
	ret += '<div class="grid-container-owners">';
	for (const row of rows) {
		// rodzaj prawa i udział
		ret += '<div class="grid-item">';
		ret += '<div class="cursor-pointer expanded" id="' + row.udzialFeatureId + '" onclick="showEgbFeature(this.id)">';
		ret += '<div><span class="item">Rodzaj prawa: </span>';
		if (row.prawo) {
			ret += row.prawo;
		} else {
			ret += '<span class="error-inline">Brak rodzaju prawa</span>';
		}
		ret += "</div>";
		ret += '<div><span class="item">Udział: </span>' + getUdzialHtml(row) + "</div>";
		ret += "</div>";
		ret += "</div>";

		// jednostka rejestrowa (przedmiot) i nieruchomości
		ret += '<div class="grid-item">';
		ret += '<div><span class="item">Jednostka rejestrowa: </span>';
		if (row.przedmiotNazwa) {
			ret +=
				'<span class="cursor-pointer" id="' +
				row.przedmiotFeatureId +
				'" onclick="showEgbFeature(this.id)">' +
				row.przedmiotNazwa +
				"</span>";
		} else {
			ret += '<span class="error-inline">Brak identyfikatora jednostki rejestrowej</span>';
		}
		ret += "</div>";

		if (row.nieruchomosci.length > 0) {
			ret += '<div><span class="item">' + row.nieruchomosciLabel + "</span>";
			ret += '<div class="div-scroll">';
			for (const nieruchomosc of row.nieruchomosci) {
				ret +=
					'<div class="cursor-pointer" id="' +
					nieruchomosc.featureId +
					'" onclick="showEgbFeature(this.id)">' +
					nieruchomosc.nazwa +
					"</div>";
			}
			ret += "</div></div>";
		} else {
			ret += '<div class="error">Brak nieruchomości</div>';
		}
		ret += "</div>";
	}
	ret += "</div>";
	return ret;
}

export function getPosiadanie(id: string) {
	return getPosiadanieHtml(getPosiadanieRows(id));
}

export function appendPosiadanie(wrapper: HTMLElement, id: string) {
	const rows = getPosiadanieRows(id);
	if (rows.length === 0) {
		return;
	}

	const div = document.createElement("div");
	div.innerHTML = '<div class="cursor-pointer item-italic">Pokaż posiadanie…</div>';
	div.addEventListener("click", function onClick(e) {
		const target = e.target as HTMLElement;
		target.classList.remove("cursor-pointer");
		target.classList.remove("item-italic");
		target.innerHTML = getPosiadanieHtml(rows);
		div.removeEventListener("click", onClick);
	});
	wrapper.appendChild(div);
}
