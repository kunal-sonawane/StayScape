function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").filter(Boolean).map(pair => {
    const index = pair.indexOf("=");
    if (index === -1) return [pair.trim(), ""];
    return [pair.slice(0, index).trim(), decodeURIComponent(pair.slice(index + 1).trim())];
  }));
}

module.exports = { parseCookies };
