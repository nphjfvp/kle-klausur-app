// Erklärungen: was jeder gesuchte Begriff bedeutet (Rechenweg) und wo man jeden Eingabewert findet (Formular).
// „wo“ beschreibt, wie man den Wert im Text oder im Bild einer Klausuraufgabe findet, ohne das Bild zu kennen.

// Schritt-Titel (Anfang) → Erklärung
export const STEP_HELP = [
  ['Vorhandene Spannungen', 'Die Spannungen, die im Querschnitt tatsächlich auftreten. Biegung: σ<sub>b</sub> = M<sub>b</sub>/W<sub>b</sub>, Torsion: τ<sub>t</sub> = T/W<sub>t</sub>. Jede wird in Mittelwert (Index m) und Ausschlag (Index a) zerlegt: wechselnd → m = 0, a = Maximalwert; schwellend → m = a = Maximalwert/2; statisch → a = 0. W<sub>b</sub> = π·d³/32 und W<sub>t</sub> = π·d³/16 für den Vollkreis, für Nuten Näherungen aus TB 11-3.'],
  ['Bauteil-Wechselfestigkeiten', 'Wie viel reine Wechselspannung der Werkstoff in der Größe des Rohteils dauerhaft aushält. Normwerte σ<sub>bW,N</sub>, τ<sub>tW,N</sub> aus TB 1-1 (gelten für 16 mm Probe) mal technologischem Größeneinfluss K<sub>t</sub> aus TB 3-11a (abhängig vom Rohteil-Ø): σ<sub>bW</sub> = K<sub>t</sub>·σ<sub>bW,N</sub>.'],
  ['Konstruktionsfaktoren', 'Fassen alles zusammen, was das gekerbte Bauteil schwächer macht als den glatten Probestab: Kerbwirkung β<sub>k</sub> (TB 3-8/3-9), geometrischer Größeneinfluss K<sub>g</sub> (TB 3-11c), Oberflächenrauheit K<sub>O</sub> (TB 3-10, aus Rz und R<sub>m</sub>) und Verfestigung K<sub>V</sub>: K<sub>D</sub> = (β<sub>k</sub>/K<sub>g</sub> + 1/K<sub>O</sub> − 1)/K<sub>V</sub> (Gl. 3.16). Je größer K<sub>D</sub>, desto schwächer der Querschnitt.'],
  ['Bauteil-Gestaltwechselfestigkeiten', 'Die Wechselfestigkeit des gekerbten Bauteils: σ<sub>bGW</sub> = σ<sub>bW</sub>/K<sub>Db</sub>, τ<sub>tGW</sub> = τ<sub>tW</sub>/K<sub>Dt</sub> (Gl. 3.17). Gilt, solange keine Mittelspannung wirkt.'],
  ['Bauteil-Gestaltausschlagfestigkeiten', 'Der Spannungsausschlag, den das gekerbte Bauteil bei vorhandener Mittelspannung dauerhaft erträgt. Mittelspannungen verringern ihn über die Mittelspannungsempfindlichkeit ψ (Gl. 3.18, 3.19). Wie die Last bei Überlastung wächst, sagt der Überlastungsfall (meist Fall 2: Mittel- und Ausschlagspannung wachsen im gleichen Verhältnis). Biegung und Torsion werden über die Vergleichsmittelspannung σ<sub>mv</sub> verknüpft (Gl. 3.20).'],
  ['Vorhandene Sicherheit gegen Dauerbruch', 'Verhältnis von ertragbarem zu vorhandenem Ausschlag, bei Biegung und Torsion zusammen: S<sub>D</sub> = 1/√((σ<sub>ba</sub>/σ<sub>bGA</sub>)² + (τ<sub>ta</sub>/τ<sub>tGA</sub>)²) (Gl. 3.23).'],
  ['Sicherheitsnachweis', 'Vergleich mit der Mindestsicherheit S<sub>D,erf</sub> (meist 1,5, TB 3-14). S<sub>D</sub> ≥ S<sub>D,erf</sub> → Nachweis erfüllt.'],
  ['Erforderlicher Durchmesser', 'Welcher Durchmesser nötig wäre, damit die Sicherheit genau S<sub>D,erf</sub> erreicht. Näherung: Spannungen ~ 1/d³, also d<sub>erf</sub> = d·(S<sub>D,erf</sub>/S<sub>D</sub>)<sup>1/3</sup>.'],
  ['Zulässige Flächenpressung', 'Größte Pressung, die die Flanken dauerhaft vertragen. Für jedes Teil (Welle, Passfeder bzw. Keil, Nabe) p<sub>zul</sub> = K<sub>t</sub>·R<sub>e</sub>/S<sub>F</sub> (zähe Werkstoffe) bzw. K<sub>t</sub>·R<sub>m</sub>/S<sub>B</sub> (Grauguss); maßgebend ist der kleinste Wert (Methode C, TB 12-1b). Häufige Lastspitzen mindern über f<sub>L</sub> (TB 12-2d).'],
  ['Passfeder wählen', 'Querschnitt b × h der Passfeder hängt nur vom Wellen-Ø ab (TB 12-2a). Tragende Höhe an der Nabe h<sub>tr</sub> = h − t<sub>1</sub> (t<sub>1</sub> = Nuttiefe in der Welle).'],
  ['Tragende Länge', 'Die Länge der Passfeder, die tatsächlich drückt: Form A (rundstirnig) l<sub>tr</sub> = l − b, Form B l<sub>tr</sub> = l. Flächenpressung p = 2·T/(d·h<sub>tr</sub>·l<sub>tr</sub>·n·φ) muss ≤ p<sub>zul</sub> sein (Gl. 12.1). Mehr als 1,3·d trägt rechnerisch nicht.'],
  ['Genormte Länge', 'Nächste Normlänge aus der Längenreihe in TB 12-2, die mindestens so lang ist wie erforderlich und in die Nabe passt.'],
  ['Erforderliche (kleinste) Fugenpressung', 'Pressung in der Fuge, die nötig ist, damit das Moment durch Reibung übertragen wird: p<sub>F,k</sub> = S<sub>H</sub>·F<sub>t</sub>/(π·D<sub>F</sub>·l<sub>F</sub>·μ) mit Umfangskraft F<sub>t</sub> = 2·T/D<sub>F</sub> (Gl. 12.9, 12.10).'],
  ['Mindestübermaß', 'Kleinstes Übermaß, das die Fugenpressung p<sub>F,k</sub> erzeugt (elastische Verformung von Nabe und Welle über die Hilfsgröße K), plus Glättung G der Rauheitsspitzen beim Fügen: Ü<sub>u</sub> = Z<sub>k</sub> + G (Gl. 12.12–12.16).'],
  ['Höchstübermaß', 'Größtes Übermaß, bei dem die Nabe (oder Welle) gerade noch nicht plastisch wird: aus der zulässigen Fugenpressung p<sub>F,g</sub> mit R<sub>e</sub>/S<sub>F</sub> (Gl. 12.17–12.20).'],
  ['Passtoleranz und Passung', 'Die Passung muss mit ihrem kleinsten Übermaß über Ü<sub>u</sub> und mit ihrem größten unter Ü<sub>o</sub> liegen. Passtoleranz P<sub>T</sub> = Ü<sub>o</sub> − Ü<sub>u</sub>, verteilt auf Bohrung (meist H) und Welle; Abmaße nach ISO 286 (TB 2-1, 2-2).'],
  ['Drehzahl', 'Umdrehungen pro Minute. Aus Geschwindigkeit und Rad- bzw. Rollen-Ø: n = v/(π·D).'],
  ['Lager auswählen', 'Erforderliche dynamische Tragzahl C<sub>erf</sub> = P·L<sub>10</sub><sup>1/p</sup> (p = 3 Kugel, 10/3 Rolle); gewählt wird das kleinste Lager der Reihe mit C ≥ C<sub>erf</sub> (TB 14-2).'],
  ['Lagerdaten', 'Abmessungen d, D, B und die Tragzahlen C (dynamisch) und C<sub>0</sub> (statisch) des Lagers aus TB 14-1 und TB 14-2. Bezeichnung 6205: 6 = Rillenkugellager, 2 = Maßreihe, 05 → d = 5·5 = 25 mm.'],
  ['Äquivalente Belastung', 'Ersatzkraft P, die dieselbe Lebensdauer ergibt wie Radial- und Axialkraft zusammen: P = X·F<sub>r</sub> + Y·F<sub>a</sub> (Gl. 14.6, X und Y aus TB 14-3a). Nominelle Lebensdauer L<sub>10</sub> = (C/P)<sup>p</sup> in Mio. Umdrehungen, in Stunden L<sub>10h</sub> = 10⁶·L<sub>10</sub>/(60·n) (Gl. 14.5a).'],
  ['Lebensdauernachweis', 'Vergleich der berechneten L<sub>10h</sub> mit der geforderten (Aufgabe oder Richtwert für die Maschinenart, TB 14-7).'],
  ['Bolzendurchmesser', 'Mindest-Ø aus der Biegebeanspruchung je nach Einbaufall: d ≈ k·√(K<sub>A</sub>·F/σ<sub>b,zul</sub>) (Gl. 9.1, k und σ<sub>b,zul</sub> aus TB 9-1).'],
  ['Bolzen nach ISO 2340', 'Nächster Norm-Ø aus TB 9-2 und vollständige Bezeichnung (Form B mit Splintlöchern, d × Länge × Splintlochabstand).'],
  ['Abscheren', 'Der Bolzen wird in zwei Querschnitten abgeschert: τ = K<sub>A</sub>·F/(2·A) mit A = π·d²/4, Vergleich mit τ<sub>zul</sub> (Gl. 9.2).'],
  ['Flächenpressung', 'Pressung zwischen Bolzen und Stange bzw. Gabel: p = F/(d·t). Muss unter p<sub>zul</sub> des schwächeren Teils liegen (Gl. 9.3, 9.4, TB 9-1).'],
  ['Biegespannung', 'Kontrolle der Biegespannung im gewählten Bolzen: σ<sub>b</sub> = M<sub>b</sub>/W mit dem Moment nach Einbaufall.'],
  ['Abmaße für', 'Oberes und unteres Abmaß von Bohrung und Welle nach ISO 286: Grundtoleranz IT aus dem Toleranzgrad (Zahl), Grundabmaß aus dem Buchstaben (TB 2-1, 2-2).'],
  ['Spiel / Übermaß', 'Höchstspiel bzw. Mindestübermaß und umgekehrt aus den Abmaßen: positiv = Spiel, negativ = Übermaß.'],
  ['Keilwellen-Daten', 'Profil aus der Bezeichnung: n Keile × Innen-Ø d × Außen-Ø D (TB 12-3a). Mittlerer Ø d<sub>m</sub> = (D + d)/2, tragende Keilhöhe h<sub>tr</sub> ≈ 0,4·(D − d).'],
  ['Festigkeitsnachweis: Flächenpressung', 'Mittlere Pressung an den Keilflanken p<sub>m</sub> = 2·T/(d<sub>m</sub>·L·h<sub>tr</sub>·0,75·n) ≤ p<sub>zul</sub> (Gl. 12.3). 0,75: nur etwa drei Viertel der Keile tragen.'],
  ['Mindest-Profillänge', 'Kürzeste tragende Länge, bei der p<sub>m</sub> gerade p<sub>zul</sub> erreicht (Gl. 12.3 nach L umgestellt).'],
];
export const stepHelp = title => { const t = String(title).replace(/<[^>]+>/g, ''); return STEP_HELP.find(([p]) => t.startsWith(p))?.[1] || ''; };

const W = {
  momentAusKraeften: 'Fehlt es im Text: Lagerkräfte aus dem Momentengleichgewicht (Summe der Momente um ein Lager = 0, Abstände aus der Bemaßung unter der Welle), dann M<sub>b</sub> = Lagerkraft × Abstand vom Lager bis zum Querschnitt.',
};
// Feld → { was, wo }
export const FIELD_HELP = {
  dauer: {
    mat: { was: 'Werkstoff der Welle bzw. Achse.', wo: 'Text („Welle aus E335“) oder Kasten „Gegeben“. Kennwerte holt die App aus TB 1-1.' },
    dRoh: { was: 'Durchmesser des Rohteils, aus dem die Welle gedreht wurde (für K<sub>t</sub>).', wo: 'Text („Rohling Ø …“, „gewalzter Rohling“). Steht nichts da: den größten Wellen-Ø im Bild nehmen.' },
    notch: { was: 'Art der Kerbe am nachzuweisenden Querschnitt.', wo: 'Im Bild die Ziffer des Querschnitts suchen, oft vergrößert als „Einzelheit X“. Durchmessersprung mit Radius → Wellenabsatz. Rechteckige Aussparung für eine Passfeder → Passfedernut (Quernut-Formel aus TB 11-3 wie in WS23K2). Loch quer durch die Welle → Querbohrung. Aufgepresste Nabe ohne Nut → Pressverband. Schmaler Einstich für einen Sicherungsring → Rechtecknut.' },
    d: { was: 'Kleiner Durchmesser am Querschnitt (bei Nut: Nutgrund = Wellen-Ø − Nuttiefe t).', wo: 'Bild: Ø-Maß direkt am Querschnitt; beim Absatz der kleinere der beiden Ø. Bei einer Nut steht die Tiefe t oft unter „Gegeben“.' },
    D: { was: 'Großer Durchmesser (Absatz) bzw. Wellen-Ø an der Nut.', wo: 'Bild: Ø-Maß auf der anderen Seite des Absatzes bzw. der Wellen-Ø, in dem die Nut sitzt (oft „D2 = …“ mit Nummer des Querschnitts).' },
    R: { was: 'Übergangsradius am Absatz.', wo: 'Bild: „R …“ an der Kante, oft nur in der vergrößerten Einzelheit. Oder Text „Übergangsradius R = …“.' },
    dB: { was: 'Durchmesser der Querbohrung.', wo: 'Bild: Ø an der Bohrung bzw. Ø des Stiftes.' },
    nKeys: { was: 'Anzahl der Passfedern am Querschnitt.', wo: 'Bild: Zahl der Nuten; meist 1.' },
    MbMode: { was: 'Wie die Biegung wirkt.', wo: 'Text („wechselndes Biegemoment“). Regel: Welle dreht sich, Kraft steht fest → wechselnd. Achse steht, Kraft ruht → statisch.' },
    Mb: { was: 'Biegemoment am Querschnitt.', wo: 'Text „M<sub>b</sub> = …“, oft mit Index des Querschnitts (M<sub>b2</sub>). ' + W.momentAusKraeften },
    Mbm: { was: 'Mittleres Biegemoment.', wo: 'Text, nur wenn Mittel- und Ausschlagwert getrennt gegeben sind.' },
    Mba: { was: 'Ausschlag des Biegemoments.', wo: 'Text, nur wenn getrennt gegeben.' },
    F: { was: 'Kraft, die das Biegemoment erzeugt.', wo: 'Text oder Kraftpfeil im Bild (F = … kN).' },
    l: { was: 'Hebelarm vom Kraftangriff bzw. Lager bis zum Querschnitt.', wo: 'Bild: Bemaßung unter der Welle zwischen Lagermitte und Querschnitt.' },
    TMode: { was: 'Wie die Torsion wirkt.', wo: 'Text („schwellendes Drehmoment“). Regel: eine Drehrichtung mit Anfahren → schwellend, Drehrichtungswechsel → wechselnd.' },
    T: { was: 'Drehmoment am Querschnitt.', wo: 'Text „T = …“ oder aus Leistung: T = 9550·P/n. Wirkt nur zwischen Antrieb (Kupplung) und Abtrieb (Zahnrad): prüfen, ob der Querschnitt dazwischen liegt, sonst T = 0.' },
    Tm: { was: 'Mittleres Drehmoment.', wo: 'Text, nur wenn getrennt gegeben.' },
    Ta: { was: 'Ausschlag des Drehmoments.', wo: 'Text, nur wenn getrennt gegeben.' },
    P: { was: 'Übertragene Leistung.', wo: 'Text (kW).' },
    n: { was: 'Drehzahl.', wo: 'Text (min⁻¹).' },
    KA: { was: 'Anwendungsfaktor für Stöße.', wo: 'Text oder TB 3-5 nach Antrieb und Stoßart. Nichts genannt: 1.' },
    Rz: { was: 'Gemittelte Rautiefe am Querschnitt.', wo: 'Text („Rz = 12,5 µm“) oder Oberflächenzeichen im Bild an der Stelle.' },
    KV: { was: 'Faktor für Oberflächenverfestigung (Kugelstrahlen, Rollen, Härten).', wo: 'Text; ohne Verfestigung 1.' },
    SDmin: { was: 'Geforderte Mindestsicherheit.', wo: 'Text; sonst 1,5 (TB 3-14).' },
    fall: { was: 'Überlastungsfall: wie Mittel- und Ausschlagspannung bei Überlast wachsen.', wo: 'Text („für Überlastungsfall 2“). Ohne Angabe bei Wellen Fall 2.' },
    beta20: { was: 'Kerbwirkungszahl Biegung für D/d = 2 (Wellenabsatz).', wo: 'TB 3-9a, linkes oberes Diagramm: an R<sub>m</sub> des Werkstoffs hochgehen, Kurve für r/d ablesen. Die App zeigt das Diagramm mit Linie.' },
    cb: { was: 'Korrekturfaktor Biegung für das tatsächliche D/d.', wo: 'TB 3-9a, Diagramm c<sub>b</sub> über D/d.' },
    beta14: { was: 'Kerbwirkungszahl Torsion für D/d = 1,4.', wo: 'TB 3-9a, rechtes oberes Diagramm.' },
    ct: { was: 'Korrekturfaktor Torsion für das tatsächliche D/d.', wo: 'TB 3-9a, Diagramm c<sub>t</sub>.' },
    Kt: { was: 'Technologischer Größeneinfluss, von Hand.', wo: 'Nur eintragen, wenn die Musterlösung einen anderen Ablesewert nimmt.' },
    betaB: { was: 'β<sub>kb</sub> von Hand.', wo: 'Nur bei abweichendem Ablesewert.' },
    betaT: { was: 'β<sub>kt</sub> von Hand.', wo: 'Nur bei abweichendem Ablesewert.' },
    Kg: { was: 'Geometrischer Größeneinfluss von Hand.', wo: 'Nur bei abweichendem Ablesewert.' },
    KOs: { was: 'Oberflächenfaktor von Hand.', wo: 'Nur bei abweichendem Ablesewert.' },
  },
  passfeder: {
    d: { was: 'Wellen-Ø an der Stelle, wo die Nabe sitzt.', wo: 'Bild: Ø-Maß an der Nabe; nicht die Rohteildicke.' },
    T: { was: 'Nenndrehmoment.', wo: 'Text oder T = 9550·P/n.' },
    KA: { was: 'Anwendungsfaktor (dynamischer Nachweis mit T<sub>eq</sub> = K<sub>A</sub>·T).', wo: 'Text oder TB 3-5.' },
    Tmax: { was: 'Größtes Drehmoment (statischer Nachweis).', wo: 'Text („Lastspitzen“, „T<sub>max</sub>“).' },
    TmaxFactor: { was: 'Lastspitze als Vielfaches des Nennmoments.', wo: 'Text („bis 2,5-fache Nennbelastung“).' },
    NL: { was: 'Wie oft Lastspitzen auftreten (für f<sub>L</sub>).', wo: 'Text („N<sub>L</sub> = 10⁵“, Anzahl Anfahrvorgänge).' },
    form: { was: 'Form der Passfeder.', wo: 'Bezeichnung „DIN 6885 – A …“ oder Bild: rund = A, gerade Stirn = B.' },
    nKeys: { was: 'Anzahl der Passfedern.', wo: 'Bild bzw. Text; meist 1.' },
    matW: { was: 'Werkstoff der Welle.', wo: 'Text.' }, matP: { was: 'Werkstoff der Passfeder.', wo: 'Text; oft E295GC oder C45+C.' }, matN: { was: 'Werkstoff der Nabe.', wo: 'Text („Nabe aus EN-GJL-200“).' },
    tN: { was: 'Wanddicke der Nabe, für den gleichwertigen Ø bei K<sub>t</sub>.', wo: 'Bild: (Naben-Außen-Ø − d)/2 oder Text „Rohteildicke t“.' },
    DN: { was: 'Außendurchmesser der Nabe.', wo: 'Bild: größter Ø der Nabe.' },
    SF: { was: 'Sicherheit gegen Fließen bzw. Bruch.', wo: 'Methode C: 1,1 (TB 12-1b).' },
    pzul: { was: 'Zulässige Pressung von Hand.', wo: 'Nur wenn die Aufgabe sie vorgibt.' },
    mode: { was: 'Ob eine Länge gesucht ist oder eine gegebene geprüft wird.', wo: 'Aufgabenstellung lesen.' },
    l: { was: 'Gesamtlänge der Passfeder.', wo: 'Bezeichnung „A 10 × 8 × 32“: letzte Zahl, oder Bild.' },
    abzug: { was: 'Länge, die nicht trägt (Spalt, Fase).', wo: 'Bild.' },
    lGiven: { was: 'Länge im Bild zum Vergleich.', wo: 'Bild.' },
  },
  keilwelle: {
    code: { was: 'Keilwellenprofil n × d × D.', wo: 'Bezeichnung „DIN ISO 14 – 6 × 26 × 30“ bzw. „DIN 5464 – 10 × 23 × 29“: erste Zahl = Anzahl Keile, dann Innen-Ø d und Außen-Ø D.' },
    L: { was: 'Tragende Profillänge = Nabenlänge.', wo: 'Text oder Bild: Länge der Nabe auf der Welle.' },
    T: { was: 'Nenndrehmoment (dynamischer Nachweis mit K<sub>A</sub>).', wo: 'Text oder T = 9550·P/n.' },
    KA: { was: 'Anwendungsfaktor.', wo: 'Text oder TB 3-5 („starke Stöße“ → hoher Wert).' },
    Tmax: { was: 'Größtes Drehmoment (statischer Nachweis).', wo: 'Text („größtes Drehmoment“, „T<sub>max</sub>“).' },
    TmaxFactor: { was: 'Lastspitze als Vielfaches von T.', wo: 'Text.' }, NL: { was: 'Häufigkeit der Lastspitzen.', wo: 'Text.' },
    matW: { was: 'Werkstoff der Welle.', wo: 'Text.' }, matN: { was: 'Werkstoff der Nabe.', wo: 'Text („Nabe aus GS 200+N“).' },
    tN: { was: 'Wanddicke der Nabe.', wo: 'Bild.' }, SF: { was: 'Sicherheit.', wo: 'Methode C: 1,1.' }, pzul: { was: 'Zulässige Pressung von Hand.', wo: 'Nur wenn vorgegeben.' },
  },
  press: {
    T: { was: 'Zu übertragendes Drehmoment.', wo: 'Text oder T = 9550·P/n.' },
    Fl: { was: 'Zusätzliche Längskraft.', wo: 'Text; meist keine.' },
    KA: { was: 'Anwendungsfaktor.', wo: 'Text oder TB 3-5.' },
    SH: { was: 'Haftsicherheit gegen Rutschen.', wo: 'Text; sonst 1,5…2.' },
    DF: { was: 'Fugendurchmesser = Wellen-Ø in der Nabe.', wo: 'Bild: Ø an der Pressstelle (nicht Fuß- oder Teilkreis eines Zahnrads).' },
    lF: { was: 'Fugenlänge = Länge der Pressfläche.', wo: 'Bild: Breite der Nabe; Fasen abziehen.' },
    DAa: { was: 'Außendurchmesser des Außenteils (Nabe).', wo: 'Bild: Außen-Ø der Nabe; beim Zahnrad der Fußkreis-Ø.' },
    DIi: { was: 'Innendurchmesser einer Hohlwelle.', wo: 'Bild; Vollwelle: leer lassen.' },
    matA: { was: 'Werkstoff des Außenteils (Nabe).', wo: 'Text.' }, matI: { was: 'Werkstoff des Innenteils (Welle).', wo: 'Text.' },
    muKey: { was: 'Haftbeiwert der Fuge.', wo: 'TB 12-6a nach Werkstoffpaarung, trocken oder geölt, Quer- oder Längspressverband (Text: „aufgeschrumpft“ = Querpressverband).' },
    mu: { was: 'Haftbeiwert von Hand.', wo: 'Nur wenn vorgegeben.' },
    RzA: { was: 'Rautiefe der Bohrung.', wo: 'Text oder Oberflächenzeichen im Bild.' }, RzI: { was: 'Rautiefe der Welle.', wo: 'Text oder Oberflächenzeichen im Bild.' },
    SFA: { was: 'Sicherheit gegen Fließen Außenteil.', wo: 'Text; sonst 1,1.' }, SFI: { was: 'Sicherheit gegen Fließen Innenteil.', wo: 'Text; sonst 1,1.' },
    holeGrade: { was: 'Toleranzgrad der Bohrung (H7 → 7).', wo: 'Text („System Einheitsbohrung H7“).' },
  },
  lager: {
    mode: { was: 'Ob ein gegebenes Lager nachgewiesen oder eins ausgewählt wird.', wo: 'Aufgabenstellung.' },
    code: { was: 'Lagerbezeichnung, z. B. 6205.', wo: 'Text oder Bild („DIN 625 – 6205“).' },
    C: { was: 'Dynamische Tragzahl aus der Klausur-Tabelle.', wo: 'Teil C der Klausur, falls dort andere Werte als im Roloff/Matek stehen.' },
    C0: { was: 'Statische Tragzahl aus der Klausur-Tabelle.', wo: 'Teil C der Klausur.' },
    dBore: { was: 'Bohrungs-Ø = Zapfen-Ø am Lagersitz.', wo: 'Bild: Ø der Welle am Lager.' },
    series: { was: 'Lagerreihe (60, 62, 63, 64).', wo: 'Text („Reihe 63“).' },
    DMax: { was: 'Größter zulässiger Außen-Ø (Bauraum).', wo: 'Text oder Bild.' },
    type: { was: 'Lagerart.', wo: 'Rillenkugellager → Kugel (p = 3), Zylinderrollenlager → Rolle (p = 10/3).' },
    Fr: { was: 'Radialkraft auf dieses eine Lager.', wo: 'Text oder aus dem Bild: Lagerkräfte über Momentengleichgewicht mit den Abständen der Bemaßung. Liegt die Last mittig zwischen zwei gleichen Lagern: F/2.' },
    Fa: { was: 'Axialkraft.', wo: 'Text; trägt meist nur das Festlager.' },
    KA: { was: 'Anwendungsfaktor.', wo: 'Text oder TB 3-5.' },
    n: { was: 'Drehzahl.', wo: 'Text, oder aus v und Rad-Ø.' },
    v: { was: 'Geschwindigkeit (Band, Fahrzeug).', wo: 'Text.' },
    DR: { was: 'Durchmesser von Rad oder Rolle.', wo: 'Text oder Bild.' },
    Lh: { was: 'Geforderte Lebensdauer in Stunden.', wo: 'Text oder Richtwert für die Maschinenart aus TB 14-7.' },
    L10req: { was: 'Geforderte Lebensdauer in Mio. Umdrehungen.', wo: 'Text.' },
  },
  bolzen: {
    F: { was: 'Kraft in der Stange.', wo: 'Text oder Kraftpfeil im Bild.' },
    KA: { was: 'Anwendungsfaktor.', wo: 'Text oder TB 3-5.' },
    load: { was: 'Belastungsart.', wo: 'Text: ruhend, schwellend oder wechselnd.' },
    fall: { was: 'Einbaufall: wo der Bolzen fest sitzt.', wo: 'Bild bzw. Text: lose in Stange und Gabel = 1, fest in der Gabel = 2, fest in der Stange = 3.' },
    gleitend: { was: 'Bewegt sich das Gelenk?', wo: 'Text („Schwenkbewegung“, „Gelenk“) → gleitend, sonst fest.' },
    tS: { was: 'Dicke der Stange (Stangenauge).', wo: 'Bild: Breite des Stangenauges.' },
    tG: { was: 'Dicke einer Gabelwange.', wo: 'Bild: Breite einer Wange der Gabel.' },
    matB: { was: 'Werkstoff des Bolzens.', wo: 'Text; leer = Normbolzen.' }, matG: { was: 'Werkstoff der Gabel.', wo: 'Text.' }, matS: { was: 'Werkstoff der Stange.', wo: 'Text.' },
  },
  passung: { fit: { was: 'Passung mit Nennmaß, z. B. Ø36 H7/s6.', wo: 'Text oder Bild (Maß mit Toleranzangabe).' } },
};
export const fieldHelp = (type, k) => FIELD_HELP[type]?.[k];

// Welche Eingaben eine Aufgabe dieses Typs braucht (für „Das musst du noch eingeben oder prüfen“)
export function needed(type, v) {
  switch (type) {
    case 'dauer': return ['mat', 'notch', 'd', ...({ absatz: ['D', 'R', 'beta20', 'cb', 'beta14', 'ct'], quernut: ['D'], rechtecknut: ['D', 'R'], querb: ['dB'] }[v.notch] || []),
      ...(v.MbFromF ? ['F', 'l'] : v.MbMode === 'getrennt' ? ['Mbm', 'Mba'] : ['Mb']), ...(v.TfromP ? ['P', 'n'] : v.TMode === 'getrennt' ? ['Tm', 'Ta'] : ['T']), 'Rz', 'dRoh', 'fall'];
    case 'passfeder': return ['d', 'T', 'matW', 'matP', 'matN', 'tN', ...(v.mode === 'pruefen' ? ['l'] : [])];
    case 'keilwelle': return ['code', 'L', v.Tmax ? 'Tmax' : 'T', 'matW', 'matN'];
    case 'press': return ['T', 'DF', 'lF', 'DAa', 'matA', 'matI', 'RzA', 'RzI'];
    case 'lager': return [...(v.mode === 'auswahl' ? ['dBore'] : ['code']), 'Fr', ...(v.n ? ['n'] : ['v', 'DR']), 'Lh'];
    case 'bolzen': return ['F', 'tS', 'tG', 'matG', 'matS'];
    default: return [];
  }
}
// Aus dem Text geschlossen, nicht wörtlich gegeben: immer im Bild prüfen
export const ALWAYS_CHECK = { dauer: ['notch', 'dRoh', 'T'] };

// Selbsttest (node js/explain.js): jeder Schritt hat eine Erklärung, jedes gebrauchte Feld einen Hinweis
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('explain.js')) {
  console.assert(stepHelp('Konstruktionsfaktoren K<sub>Db</sub>, K<sub>Dt</sub>').startsWith('Fassen'), 'step');
  for (const [t, v] of [['dauer', { notch: 'absatz' }], ['dauer', { notch: 'querb', MbFromF: true }], ['passfeder', { mode: 'pruefen' }], ['keilwelle', {}], ['press', {}], ['lager', { mode: 'auswahl' }], ['bolzen', {}]])
    for (const k of needed(t, v)) console.assert(fieldHelp(t, k), 'Hilfe fehlt', t, k);
  console.log('explain.js ok');
}
