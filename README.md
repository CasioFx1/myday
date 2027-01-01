# My Day

Malé okénko na plochu Windows: lístečky s úkoly, termíny s odpočtem, schránka a screenshoty. Umí se zmenšit do pilulky.

**Instalace:** v části [Releases](https://github.com/CasioFx1/myday/releases/latest) stáhni `My-Day-setup.exe`. Další verze si aplikace stahuje sama.

Data zůstávají v počítači. Synchronizace mezi počítači jde zapnout přes vlastní databázi Firebase.

## Vývoj

```
npm ci
npm start
```

- `panel.html` je stránka s lístečky, `src/` funkce navíc pro aplikaci, `main.js` okno a systém.
- Vydání: zvyš `version` v `package.json` a nahraj to do `main`. Když taková verze ještě nevyšla, GitHub ji sestaví a vydá sám.
