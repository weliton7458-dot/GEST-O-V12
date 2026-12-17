document.addEventListener("DOMContentLoaded", () => {
  // 1. Intro e barra de progresso
  const introOverlay = document.getElementById("introOverlay");
  const progressBar = document.getElementById("progressBar");
  const pingVal = document.getElementById("pingVal");

  if (progressBar && introOverlay) {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.floor(Math.random() * 18) + 10;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        setTimeout(() => {
          introOverlay.style.opacity = "0";
          introOverlay.style.pointerEvents = "none";
          setTimeout(() => introOverlay.remove(), 400);
        }, 250);
      }
      progressBar.style.width = `${progress}%`;
    }, 120);
  }

  // 2. Data e hora em tempo real
  const liveDateTimeEl = document.getElementById("liveDateTime");
  function updateClock() {
    if (!liveDateTimeEl) return;
    const now = new Date();
    liveDateTimeEl.textContent = now.toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "medium"
    });
  }
  updateClock();
  setInterval(updateClock, 1000);

  // 3. IP público do visitante
  const userIpEl = document.getElementById("userIp");
  async function fetchUserIp() {
    if (!userIpEl) return;
    try {
      const res = await fetch("https://api.ipify.org?format=json", { cache: "no-store" });
      const data = await res.json();
      userIpEl.textContent = data.ip || "Indisponível";
    } catch {
      userIpEl.textContent = "Não detectado";
    }
  }
  fetchUserIp();

  // 4. Medição de ping (latência HTTP)
  const livePingEl = document.getElementById("livePing");
  async function measurePing() {
    const start = performance.now();
    try {
      await fetch(`${window.location.href.split("#")[0]}?ping=${Date.now()}`, {
        method: "HEAD",
        cache: "no-store"
      });
      const ms = Math.max(1, Math.round(performance.now() - start));
      if (livePingEl) livePingEl.textContent = `${ms} ms`;
      if (pingVal) pingVal.textContent = `${ms} ms`;
    } catch {
      if (livePingEl) livePingEl.textContent = "N/D";
    }
  }
  measurePing();
  setInterval(measurePing, 10000);

  // 5. Localização, temperatura, umidade, qualidade do ar e previsão do tempo
  const locationLabelEl = document.getElementById("locationLabel");
  const weatherTempEl = document.getElementById("weatherTemp");
  const weatherHumidityEl = document.getElementById("weatherHumidity");
  const airQualityEl = document.getElementById("airQuality");
  const forecastSummaryEl = document.getElementById("forecastSummary");
  const btnRefreshTelemetry = document.getElementById("btnRefreshTelemetry");

  const weatherCodeMap = {
    0: "Céu limpo",
    1: "Predomínio de sol",
    2: "Parcialmente nublado",
    3: "Nublado",
    45: "Névoa",
    48: "Nevoeiro",
    51: "Garoa fraca",
    61: "Chuva fraca",
    63: "Chuva moderada",
    65: "Chuva forte",
    80: "Pancadas de chuva",
    95: "Trovoadas"
  };

  function classifyAQI(aqi) {
    if (aqi == null || Number.isNaN(aqi)) return "Indisponível";
    if (aqi <= 20) return `Excelente (${aqi} AQI)`;
    if (aqi <= 50) return `Boa (${aqi} AQI)`;
    if (aqi <= 100) return `Moderada (${aqi} AQI)`;
    if (aqi <= 150) return `Ruim p/ grupos sensíveis (${aqi} AQI)`;
    return `Ruim (${aqi} AQI)`;
  }

  async function loadWeatherAndAir(lat, lon, regionName) {
    if (locationLabelEl) {
      locationLabelEl.textContent = `${regionName} (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
    }

    try {
      const [weatherRes, airRes] = await Promise.all([
        fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`
        ),
        fetch(
          `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi`
        )
      ]);

      const weatherData = await weatherRes.json();
      const airData = await airRes.json();

      const temp = weatherData?.current?.temperature_2m;
      const humidity = weatherData?.current?.relative_humidity_2m;
      const currentCode = weatherData?.current?.weather_code;
      const aqi = airData?.current?.us_aqi;

      if (weatherTempEl) weatherTempEl.textContent = temp != null ? `${temp}°C` : "--";
      if (weatherHumidityEl) weatherHumidityEl.textContent = humidity != null ? `${humidity}%` : "--";
      if (airQualityEl) airQualityEl.textContent = classifyAQI(aqi);

      const condNow = weatherCodeMap[currentCode] || "Condição variável";
      const maxToday = weatherData?.daily?.temperature_2m_max?.[0];
      const minToday = weatherData?.daily?.temperature_2m_min?.[0];
      const tomorrowCode = weatherData?.daily?.weather_code?.[1];
      const tomorrowMax = weatherData?.daily?.temperature_2m_max?.[1];
      const tomorrowMin = weatherData?.daily?.temperature_2m_min?.[1];

      if (forecastSummaryEl) {
        const todayPart = `${condNow} agora (Mín ${minToday ?? "--"}°C / Máx ${maxToday ?? "--"}°C hoje)`;
        const tomorrowPart = tomorrowMax != null
          ? ` • Amanhã: ${weatherCodeMap[tomorrowCode] || "Previsão"} (Mín ${tomorrowMin ?? "--"}°C / Máx ${tomorrowMax}°C)`
          : "";
        forecastSummaryEl.textContent = todayPart + tomorrowPart;
      }
    } catch {
      if (forecastSummaryEl) {
        forecastSummaryEl.textContent = "Não foi possível carregar os dados meteorológicos no momento.";
      }
    }
  }

  function requestRegionWeather() {
    if (locationLabelEl) locationLabelEl.textContent = "Solicitando localização da região...";

    if (!navigator.geolocation) {
      loadWeatherAndAir(-2.4431, -54.7083, "Santarém, PA (padrão)");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWeatherAndAir(pos.coords.latitude, pos.coords.longitude, "Localização atual");
      },
      () => {
        loadWeatherAndAir(-2.4431, -54.7083, "Santarém, PA (localização padrão)");
      },
      { timeout: 8000 }
    );
  }

  if (btnRefreshTelemetry) {
    btnRefreshTelemetry.addEventListener("click", requestRegionWeather);
  }
  requestRegionWeather();

  // 6. Menu mobile e formulário WhatsApp
  const menuToggle = document.getElementById("menuToggle");
  const navMenu = document.getElementById("navMenu");
  if (menuToggle && navMenu) {
    menuToggle.addEventListener("click", () => {
      navMenu.classList.toggle("active");
    });
  }

  const whatsappForm = document.getElementById("whatsappForm");
  if (whatsappForm) {
    whatsappForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const nome = document.getElementById("nome")?.value.trim() || "";
      const servico = document.getElementById("servico")?.value.trim() || "";
      const mensagem = document.getElementById("mensagem")?.value.trim() || "";

      const texto = `Olá, WKB Sistemas e Tecnologia! Meu nome é *${nome}*.%0A*Serviço:* ${servico || "Não informado"}%0A*Detalhes:* ${mensagem || "Sem detalhes"}`;
      window.open(`https://wa.me/5593991192244?text=${texto}`, "_blank", "noopener,noreferrer");
    });
  }

  // 7. Widget flutuante WhatsApp
  const waFloatBtn = document.getElementById("waFloatBtn");
  const waChatBox = document.getElementById("waChatBox");
  const waCloseBtn = document.getElementById("waCloseBtn");
  const waSendBtn = document.getElementById("waSendBtn");
  const waInputMsg = document.getElementById("waInputMsg");

  if (waFloatBtn && waChatBox) {
    waFloatBtn.addEventListener("click", () => {
      waChatBox.classList.toggle("open");
    });
  }
  if (waCloseBtn && waChatBox) {
    waCloseBtn.addEventListener("click", () => {
      waChatBox.classList.remove("open");
    });
  }
  function sendWidgetMessage() {
    if (!waInputMsg) return;
    const msg = waInputMsg.value.trim();
    if (!msg) return;
    window.open(`https://wa.me/5593991192244?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    waInputMsg.value = "";
  }
  if (waSendBtn) waSendBtn.addEventListener("click", sendWidgetMessage);
  if (waInputMsg) {
    waInputMsg.addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendWidgetMessage();
    });
  }

  // 8. Banner de consentimento de cookies
  const cookieBanner = document.getElementById("cookieBanner");
  const btnAcceptCookies = document.getElementById("btnAcceptCookies");
  const btnRejectCookies = document.getElementById("btnRejectCookies");

  const cookieChoice = localStorage.getItem("wkb_cookie_consent");
  if (!cookieChoice && cookieBanner) {
    cookieBanner.style.display = "block";
  }

  if (btnAcceptCookies) {
    btnAcceptCookies.addEventListener("click", () => {
      localStorage.setItem("wkb_cookie_consent", "accepted");
      if (cookieBanner) cookieBanner.style.display = "none";
    });
  }

  if (btnRejectCookies) {
    btnRejectCookies.addEventListener("click", () => {
      localStorage.setItem("wkb_cookie_consent", "rejected");
      if (cookieBanner) cookieBanner.style.display = "none";
    });
  }

  // 9. Feed automático de notícias de tecnologia (Canaltech via RSS2JSON)
  const techNewsGrid = document.getElementById("techNewsGrid");
  const RSS_URL = "https://canaltech.com.br/rss/";
  const API_URL = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(RSS_URL)}`;

  async function loadTechNews() {
    if (!techNewsGrid) return;
    try {
      const res = await fetch(API_URL, { cache: "no-store" });
      const data = await res.json();
      if (!data.items || !data.items.length) throw new Error("Sem itens");

      const items = data.items.slice(0, 6);
      techNewsGrid.innerHTML = items.map((item) => {
        const pubDate = item.pubDate
          ? new Date(item.pubDate.replace(" ", "T")).toLocaleString("pt-BR", {
              dateStyle: "short",
              timeStyle: "short"
            })
          : "";
        return `
          <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="glass-card" style="display: flex; flex-direction: column; justify-content: space-between; padding: 18px; text-decoration: none; color: inherit; transition: transform 0.2s ease;">
            <div>
              <span style="font-size: 0.72rem; color: #00e5ff; text-transform: uppercase; letter-spacing: 0.5px;">Canaltech</span>
              <h3 style="font-size: 1rem; margin: 8px 0 10px; line-height: 1.35;">${item.title}</h3>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; opacity: 0.75; margin-top: 8px;">
              <span>${pubDate}</span>
              <span style="color: #00e5ff;">Ler <i class="fa-solid fa-arrow-up-right-from-square"></i></span>
            </div>
          </a>
        `;
      }).join("");
    } catch {
      techNewsGrid.innerHTML = `
        <div class="glass-card" style="padding: 20px;">
          <p style="margin: 0; opacity: 0.85;">Não foi possível carregar as notícias agora. Acesse diretamente o <a href="https://canaltech.com.br/" target="_blank" rel="noopener noreferrer" style="color: #00e5ff;">Canaltech</a>.</p>
        </div>
      `;
    }
  }
  loadTechNews();

  // 10. Verificação de atualização da página a cada 1 minuto (60000 ms)
  let initialPageHash = null;

  async function hashText(text) {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  }

  async function checkForPageUpdates() {
    try {
      const res = await fetch(`${window.location.href.split("#")[0]}?v=${Date.now()}`, {
        cache: "no-store"
      });
      if (!res.ok) return;
      const html = await res.text();
      const currentHash = await hashText(html);

      if (initialPageHash === null) {
        initialPageHash = currentHash;
      } else if (currentHash !== initialPageHash) {
        window.location.reload();
      }
    } catch {
      // Ignora erro de rede temporário
    }
  }

  checkForPageUpdates();
  setInterval(() => {
    checkForPageUpdates();
    loadTechNews();
  }, 60000);
});