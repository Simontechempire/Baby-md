const BASE = "https://";
async function getJson(url) {
  const response = await fetch(url, { headers: { "user-agent": "BabyMD-WhatsApp-Bot/1.0", accept: "application/json" }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("API returned HTTP "+response.status);
  return response.json();
}
const clean = value => String(value || "").trim();
const enc = encodeURIComponent;
const splitPair = input => {
  const [pair, ...rest] = input.split(/\s+/);
  const [from, to] = (pair || "").split(/[|,]/);
  return { from, to, text: rest.join(" ") };
};

export async function handleFreeApiCommand(ctx) {
  const { sock, message, chat, command, args } = ctx;
  const reply = text => sock.sendMessage(chat, { text }, { quoted: message });
  try {
    switch (command) {
      case "weather": {
        const place = clean(args);
        if (!place) { await reply("Usage: "+ctx.config.prefix+"weather Lagos"); return true; }
        const geo = await getJson(BASE+"geocoding-api.open-meteo.com/v1/search?name="+enc(place)+"&count=1&language=en&format=json");
        const location = geo.results?.[0];
        if (!location) { await reply("Location not found. Try a city name."); return true; }
        const data = await getJson(BASE+"api.open-meteo.com/v1/forecast?latitude="+location.latitude+"&longitude="+location.longitude+"&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto");
        const w = data.current;
        await reply("🌦️ *Weather — "+location.name+", "+(location.country||"")+"*\nTemperature: "+w.temperature_2m+"°C\nFeels like: "+w.apparent_temperature+"°C\nHumidity: "+w.relative_humidity_2m+"%\nWind: "+w.wind_speed_10m+" km/h\nPrecipitation: "+w.precipitation+" mm\nWeather code: "+w.weather_code+"\nSource: Open-Meteo");
        return true;
      }
      case "currency": {
        const [amountRaw, fromRaw, toRaw] = clean(args).split(/\s+/);
        const amount = Number(amountRaw);
        const from = (fromRaw||"").toUpperCase(), to = (toRaw||"").toUpperCase();
        if (!Number.isFinite(amount)||amount<=0||!/^[A-Z]{3}$/.test(from)||!/^[A-Z]{3}$/.test(to)) { await reply("Usage: "+ctx.config.prefix+"currency 100 USD NGN"); return true; }
        const data = await getJson(BASE+"api.frankfurter.app/latest?amount="+amount+"&from="+from+"&to="+to);
        await reply(amount+" "+from+" = "+data.rates[to]+" "+to+"\nRate date: "+data.date+"\nSource: Frankfurter");
        return true;
      }
      case "translate": {
        const { from, to, text } = splitPair(clean(args));
        if (!/^[a-z]{2,3}$/i.test(from||"")||!/^[a-z]{2,3}$/i.test(to||"")||!text) { await reply("Usage: "+ctx.config.prefix+"translate en|fr Hello world"); return true; }
        const data = await getJson(BASE+"api.mymemory.translated.net/get?q="+enc(text)+"&langpair="+enc(from+"|"+to));
        if (data.responseStatus !== 200 || !data.responseData?.translatedText) throw new Error("Translation service did not return a translation.");
        await reply("🌐 *Translation ("+from+" → "+to+")*\n"+data.responseData.translatedText+"\n\nSource: MyMemory");
        return true;
      }
      case "country": {
        const name = clean(args);
        if (!name) { await reply("Usage: "+ctx.config.prefix+"country Nigeria"); return true; }
        const data = await getJson(BASE+"restcountries.com/v3.1/name/"+enc(name));
        const c = data[0];
        if (!c) { await reply("Country not found."); return true; }
        await reply("🌍 *"+c.name.common+"*\nOfficial: "+c.name.official+"\nCapital: "+(c.capital||["Unknown"]).join(", ")+"\nRegion: "+c.region+" / "+(c.subregion||"")+"\nPopulation: "+Number(c.population||0).toLocaleString()+"\nArea: "+(c.area||"Unknown")+" km²\nCurrency: "+Object.values(c.currencies||{}).map(x=>x.name+" ("+x.symbol+")").join(", ")+"\nLanguages: "+Object.values(c.languages||{}).join(", "));
        return true;
      }
      case "wiki": {
        const topic = clean(args);
        if (!topic) { await reply("Usage: "+ctx.config.prefix+"wiki topic"); return true; }
        const data = await getJson(BASE+"en.wikipedia.org/api/rest_v1/page/summary/"+enc(topic.replace(/\s+/g,"_")));
        await reply("📚 *"+(data.title||topic)+"*\n"+(data.extract||"No summary available.")+"\n\n"+(data.content_urls?.desktop?.page||""));
        return true;
      }
      case "joke": {
        const j = await getJson(BASE+"official-joke-api.appspot.com/random_joke");
        await reply("😂 "+j.setup+"\n\n"+j.punchline);
        return true;
      }
      case "advice": {
        const a = await getJson(BASE+"api.adviceslip.com/advice");
        await reply("💡 "+a.slip.advice);
        return true;
      }
      case "fact": {
        const f = await getJson(BASE+"uselessfacts.jsph.pl/api/v2/facts/random?language=en");
        await reply("🧠 "+f.text);
        return true;
      }
      case "numberfact": {
        const value = clean(args);
        if (!/^\d{1,9}$/.test(value)) { await reply("Usage: "+ctx.config.prefix+"numberfact 42"); return true; }
        const f = await getJson(BASE+"numbersapi.com/"+value+"/trivia?json");
        await reply("🔢 "+f.text);
        return true;
      }
      case "dog": {
        const d = await getJson(BASE+"dog.ceo/api/breeds/image/random");
        if (d.status !== "success" || !d.message) throw new Error("Dog image service returned no image.");
        await sock.sendMessage(chat, { image: { url: d.message }, caption: "🐶 Random dog photo" }, { quoted: message });
        return true;
      }
      case "cat": {
        const data = await getJson(BASE+"api.thecatapi.com/v1/images/search");
        if (!data[0]?.url) throw new Error("Cat image service returned no image.");
        await sock.sendMessage(chat, { image: { url: data[0].url }, caption: "🐱 Random cat photo" }, { quoted: message });
        return true;
      }
      case "qr": {
        const value = clean(args);
        if (!value) { await reply("Usage: "+ctx.config.prefix+"qr text or URL"); return true; }
        const url = BASE+"api.qrserver.com/v1/create-qr-code/?size=600x600&format=png&data="+enc(value);
        await sock.sendMessage(chat, { image: { url }, caption: "QR code generated from your text." }, { quoted: message });
        return true;
      }
      default:
        return false;
    }
  } catch (error) {
    await reply("❌ "+command+" failed: "+(error?.message||"The free service is temporarily unavailable. Try again later."));
    return true;
  }
}
