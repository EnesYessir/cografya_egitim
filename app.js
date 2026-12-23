(() => {
      const turkeyBounds = [[35.7, 25.5], [42.3, 45.0]];
      const map = L.map("map", { zoomControl: false, minZoom: 5 }).setView([39.0, 35.2], 6);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      const measureGroup = L.layerGroup().addTo(map);
      const measurePoints = [];
      let measureMode = false;
      const activeLayers = new Set();
      const status = document.getElementById("map-status");
      const note = document.getElementById("layer-note");
      const baseControl = document.getElementById("basemap");
      const mapCaption = document.getElementById("map-caption");
      const today = new Date();
      const nasaImageDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      let selectedBase = "relief";
      let baseBeforeThematic = "relief";
      let nasaFallbackUsed = false;
      const baseLayers = new Map();
      const dataLayers = new Map();
      const earthquakeGroups = new Map();
      const waterFocusGroups = new Map();
      const vrMaps = [];
      let earthquakeData;
      const notes = {
        water: '<strong>Akarsular ve göller · Topografik hidroğrafya.</strong> Türkiye ölçeğinde bütün ülkeyi, bölgesel ölçekte akarsu ve göl ayrıntılarını gösterir. Mavi su çizgileri ve adları yakından daha net görünür. Kaynaklar: <a href="https://www.arcgis.com/home/item.html?id=30e5fe3149c34df1ba922e6f5bbf808f" target="_blank" rel="noreferrer">Esri World Topographic Map</a> · <a href="https://www.arcgis.com/home/item.html?id=9f86716d941c4410b0b406d911754b2c" target="_blank" rel="noreferrer">Esri Hydro Reference</a>.',
        transport: "<strong>Ulaşım · Esri World Transportation.</strong> Haritadaki yol ağı gerçek harita verisidir; anlık trafik yoğunluğunu göstermez. Veri servisi Esri tarafından sağlanır.",
        earthquakes: ' <strong>Deprem hareketliliği · USGS.</strong> Türkiye ve çevresinde son 30 günde kaydedilen depremler gösterilir. Bu, risk haritası veya tahmin değildir. Resmî tehlike bilgisi için <a href="https://tdth.afad.gov.tr/" target="_blank" rel="noreferrer">AFAD Türkiye Deprem Tehlike Haritası</a>\'na bak.',
        population: '<strong>Nüfus yoğunluğu · NASA GPW 2020.</strong> Bu gerçek küresel nüfus yoğunluğu rasteridir (2020). İl bazında yıllık nüfus ve göç sayıları için <a href="https://data.tuik.gov.tr/" target="_blank" rel="noreferrer">TÜİK</a>\'i incele; bu harita göç hareketini göstermez.',
        climate: '<strong>Arazi örtüsü · NASA MODIS 2024.</strong> Haritada gerçek uydu tabanlı arazi örtüsü sınıfları gösterilir; bu bir iklim tahmini değildir. İklim bilgileri için <a href="https://www.mgm.gov.tr/" target="_blank" rel="noreferrer">Meteoroloji Genel Müdürlüğü</a>\'nü incele.',
        soil: "<strong>Türkiye'de topraklar · il bazında eğitim verisi.</strong> Renk, her il için listelenen ilk örnek türü gösterir. Bir ili seçerek o ilde paylaşılan diğer örnek türleri de incele. İl sınırları toprak sınırları değildir; il içinde birden fazla tür bulunabilir.",
        contours: '<strong>İzohips · eş yükselti eğrileri.</strong> Her çizgi aynı yükseltideki noktaları birleştirir. Eğriler sıklaştıkça eğim artar. Topografik harita OpenTopoMap ve OpenStreetMap verilerini kullanır.',
        questions: "<strong>Harita üzerinde coğrafya soruları.</strong> Mor işaretlere dokunarak soruyu yanıtla. Yanlış yanıtta ipucu verilir; doğru yanıtı bulana kadar yeniden deneyebilirsin."
      };
      const layerLabels = { water: "Sular ve topoğrafya", transport: "Ulaşım", earthquakes: "Deprem hareketliliği", population: "Nüfus yoğunluğu", climate: "Arazi örtüsü", soil: "Toprak türleri", contours: "İzohips", questions: "Soru noktaları" };
      const waterPlaces = {
        kizilirmak: { name: "Kızılırmak", center: [39.9, 35.6], zoom: 8 },
        sakarya: { name: "Sakarya Nehri", center: [40.1, 30.5], zoom: 9 },
        yesilirmak: { name: "Yeşilırmak", center: [40.8, 36.1], zoom: 9 },
        firat: { name: "Fırat Nehri", center: [38.6, 39.4], zoom: 8 },
        dicle: { name: "Dicle Nehri", center: [37.9, 40.2], zoom: 8 },
        van: { name: "Van Gölü", center: [38.6563, 42.8074], zoom: 8 },
        tuz: { name: "Tuz Gölü", center: [38.8, 33.4], zoom: 8 },
        beysehir: { name: "Beyşehir Gölü", center: [37.7, 31.6], zoom: 9 }
      };
      const mapQuestions = window.GeoAtlasData.mapQuestions;
      const studyTracks = window.GeoAtlasData.studyTracks;
      const soilProvinceTypes = window.GeoAtlasData.soilProvinceTypes;
      const soilTypeColors = {
        "Kahverengi orman": "#557a43", "Podzol": "#587d88", "Terra rossa": "#b64d3e",
        "Kahverengi bozkır": "#a38a55", "Kestane renkli bozkır": "#b58946",
        "Çernezyom": "#554737", "Vertisol": "#7970a2", "Rendzina": "#8f7357",
        "Halomorfik": "#ad9d70", "Hidromorfik": "#4d91a0", "Alüvyal": "#b8813e",
        "Kolüvyal": "#88734c", "Litosol": "#7c8588", "Regosol": "#9a7957",
        "Lös": "#c3a45b", "Moren": "#68808f"
      };
      const soilTypeDescriptions = {
        "Kahverengi orman": "Orman örtüsünün yaygın olduğu alanlarda görülür.",
        "Podzol": "Yıkanmanın güçlü olduğu serin ve nemli alanlarda görülür.",
        "Terra rossa": "Kireç taşı çevresinde görülen kırmızı renkli topraktır.",
        "Kahverengi bozkır": "Yarı kurak iç kesimlerde, bozkır örtüsü altında görülür.",
        "Kestane renkli bozkır": "İç kesimlerin daha yağışlı bozkır alanlarında görülür.",
        "Çernezyom": "Çayır örtüsü altında oluşan, humusça zengin koyu renkli topraktır.",
        "Vertisol": "Kil oranı yüksek, ıslanıp kurudukça çatlayan topraktır.",
        "Rendzina": "Kireçli ana kaya üzerinde gelişen intrazonal topraktır.",
        "Halomorfik": "Tuz birikiminin belirgin olduğu topraktır.",
        "Hidromorfik": "Suyun uzun süre etkili olduğu alanlarda oluşur.",
        "Alüvyal": "Akarsuların taşıyıp biriktirdiği malzemelerden oluşur.",
        "Kolüvyal": "Yamaç eteklerinde taşınan malzemenin birikmesiyle oluşur.",
        "Litosol": "Sığ ve taşlı, ana kayaya yakın topraktır.",
        "Regosol": "Gevşek volkanik malzemeler üzerinde gelişebilir.",
        "Lös": "Rüzgârın taşıyıp biriktirdiği ince tozlu malzemeden oluşur.",
        "Moren": "Buzulların taşıdığı ve biriktirdiği malzemelerden oluşur."
      };
      const soilBoundaryUrl = "https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/turkey.geojson";
      let soilGeoJsonPromise;

      function createBaseLayer(name, owner) {
        const layers = {
          terrain: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          }),
          relief: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer/tile/{z}/{y}/{x}", {
            maxNativeZoom: 13, maxZoom: 19, attribution: "Map tiles &copy; Esri"
          }),
          satellite: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
            maxZoom: 19, attribution: "Imagery &copy; Esri"
          }),
          topographic: L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}", {
            maxZoom: 19, attribution: "Map tiles &copy; Esri"
          }),
          contours: L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
            maxNativeZoom: 17, maxZoom: 17, subdomains: "abc",
            attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Map style: <a href="https://opentopomap.org/">OpenTopoMap</a>'
          }),
          nasa: L.tileLayer(`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${nasaImageDate}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpeg`, {
            maxNativeZoom: 9, maxZoom: 19, attribution: "Imagery courtesy NASA EOSDIS GIBS"
          })
        };
        const layer = layers[name];
        if (name === "nasa") {
          layer.on("tileerror", () => {
            if (owner !== map || nasaFallbackUsed || selectedBase !== "nasa") return;
            nasaFallbackUsed = true;
            forEachMap(ownerMap => setBaseLayer("satellite", ownerMap));
            baseControl.value = "satellite";
            note.innerHTML = "<strong>NASA görüntüsü şu anda kullanılamıyor.</strong> Harita çalışmaya devam ediyor; Esri uydu görüntüsüne geçildi.";
          });
        }
        return layer;
      }

      function createDataLayer(name) {
        if (name === "questions") return createQuestionLayer();
        const layers = {
          water: L.tileLayer("https://tiles.arcgis.com/tiles/P3ePLMYs2RVChkJx/arcgis/rest/services/Esri_Hydro_Reference_Overlay/MapServer/tile/{z}/{y}/{x}", {
            maxNativeZoom: 8, maxZoom: 19, opacity: .9, attribution: "Hydrography &copy; Esri"
          }),
          transport: L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", {
            maxZoom: 19, attribution: "Map data &copy; Esri"
          }),
          population: L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GPW_Population_Density_2020/default/default/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png", {
            maxNativeZoom: 7, maxZoom: 19, opacity: .8, attribution: "Population data: NASA SEDAC GPW 2020"
          }),
          climate: L.tileLayer("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual/default/2024-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png", {
            maxNativeZoom: 8, maxZoom: 19, opacity: .78, attribution: "Land cover: NASA MODIS 2024"
          })
        };
        return layers[name];
      }

      function createQuestionLayer() {
        const group = L.layerGroup();
        mapQuestions.forEach(question => {
          const content = document.createElement("div");
          const prompt = document.createElement("p");
          prompt.className = "map-question-prompt";
          prompt.textContent = question.question;
          const choices = document.createElement("div");
          choices.className = "map-question-choices";
          const feedback = document.createElement("p");
          feedback.className = "map-question-feedback";
          feedback.setAttribute("aria-live", "polite");
          question.choices.forEach((choice, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "map-question-choice";
            button.textContent = choice;
            button.addEventListener("click", () => {
              if (index !== question.answer) {
                feedback.textContent = `Bir daha dene. İpucu: ${question.hint}`;
                feedback.style.color = "#a85c37";
                return;
              }
              feedback.textContent = "Doğru yanıt! Haritadaki konumu incelemeye devam et. ✓";
              feedback.style.color = "#2f7156";
              choices.querySelectorAll("button").forEach(option => { option.disabled = true; });
            });
            choices.append(button);
          });
          content.append(prompt, choices, feedback);
          L.circleMarker(question.center, {
            radius: 8, color: "#4d4382", fillColor: "#9386d8", fillOpacity: .95, weight: 2
          }).bindPopup(content).bindTooltip(question.place, { direction: "top", offset: [0, -7] }).addTo(group);
        });
        return group;
      }

      function setBaseLayer(name, owner = map) {
        const previous = baseLayers.get(owner);
        if (previous) owner.removeLayer(previous);
        const next = createBaseLayer(name, owner);
        next.addTo(owner);
        baseLayers.set(owner, next);
        if (owner === map) {
          selectedBase = name;
          if (name === "nasa") nasaFallbackUsed = false;
          const captions = {
            terrain: "Fiziki harita: OpenStreetMap. Gerçek zamanlı uydu görüntüsü için uydu seçeneğini kullan.",
            relief: "Yükselti kabartması: Esri World Terrain. Topografya verisi gerçek zamanlı değildir.",
            satellite: "Uydu görüntüsü: Esri World Imagery. Canlı yayın değildir; görüntü tarihi bölgeye göre değişir.",
            topographic: "Topografik harita: Esri World Topographic Map. Akarsu, göl, kıyı ve yükselti bilgileri içerir.",
            contours: "İzohips: OpenTopoMap. Aynı yükseltideki noktaları birleştiren eğrileri incele.",
            nasa: `Uydu görüntüsü: NASA VIIRS, ${nasaImageDate}. Günlük uydu ürünü; canlı yayın değildir.`
          };
          mapCaption.textContent = captions[name];
          if (!activeLayers.size) {
            status.textContent = name === "relief" ? "Türkiye — Yükselti kabartması"
              : name === "topographic" ? "Türkiye — Topografik harita"
                : name === "contours" ? "Türkiye — İzohips" : "Türkiye — Fiziki görünüm";
          }
        }
      }

      function addDataLayer(name, owner) {
        if (name === "contours") return;
        if (name === "soil") {
          addSoilLayer(owner);
          return;
        }
        if (name === "earthquakes") {
          const group = earthquakeGroups.get(owner);
          if (group && !owner.hasLayer(group)) group.addTo(owner);
          return;
        }
        const layer = createDataLayer(name);
        if (typeof layer.setOpacity === "function") {
          layer.setOpacity(Number(document.getElementById("layer-opacity").value) / 100);
        }
        const layers = dataLayers.get(owner) || new Map();
        layers.set(name, layer);
        dataLayers.set(owner, layers);
        layer.addTo(owner);
      }

      function removeDataLayer(name, owner) {
        if (name === "earthquakes") {
          const group = earthquakeGroups.get(owner);
          if (group) owner.removeLayer(group);
          return;
        }
        const layer = dataLayers.get(owner)?.get(name);
        if (layer) owner.removeLayer(layer);
      }

      setBaseLayer("relief");
      earthquakeGroups.set(map, createEarthquakeGroup());

      const elevationLegendItems = [
        { color: "#238b45", label: "Koyu yeşil · 0–200 m", description: "Deniz seviyesine yakın kıyı ovaları: Çukurova, Bafra, Çarşamba ve Marmara Depresyonu." },
        { color: "#8bcf70", label: "Açık yeşil · 200–500 m", description: "Alçak alanlar; Ege çöküntü ovaları ve Güneydoğu Anadolu'nun güney sınırları." },
        { color: "#f4d84a", label: "Sarı · 500–1.000 m", description: "Orta yükseklikteki ovalar ve platolar: Konya Ovası, Ankara çevresi ve Ergene Havzası." },
        { color: "#ed963d", label: "Turuncu · 1.000–1.500 m", description: "Yüksek düzlükler; Doğu Anadolu'nun alçak düzlükleri ve İç Anadolu'nun yüksek platoları." },
        { color: "#b8865b", label: "Açık kahverengi · 1.500–2.000 m", description: "Yüksek platolar; Erzurum-Kars platolarının başlangıç kesimleri." },
        { color: "#70482f", label: "Koyu kahverengi · 2.000 m ve üzeri", description: "Sıradağlar ve yüksek zirveler: Toroslar, Kuzey Anadolu Dağları ve Ağrı Dağı." },
        { color: "#ffffff", label: "Beyaz", description: "Yüksek zirvelerde kar veya buz; her beyaz alan kalıcı kar değildir." },
        { color: "#43a9d8", label: "Mavi", description: "Denizler, göller ve akarsular; koyu tonlar genellikle daha derin suları gösterir." }
      ];
      const elevationLegend = L.control({ position: "bottomleft" });
      elevationLegend.onAdd = () => {
        const container = L.DomUtil.create("section", "elevation-legend");
        container.setAttribute("aria-label", "Harita renkleri ve yükselti açıklamaları");
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "elevation-legend-toggle";
        toggle.textContent = "Renk ve yükselti anahtarı";
        toggle.setAttribute("aria-expanded", "false");
        const content = document.createElement("div");
        content.className = "elevation-legend-content";
        content.hidden = true;
        const list = document.createElement("div");
        list.className = "elevation-legend-list";
        elevationLegendItems.forEach(item => {
          const row = document.createElement("div");
          row.className = "elevation-legend-item";
          const swatch = document.createElement("span");
          swatch.className = "elevation-legend-swatch";
          swatch.style.backgroundColor = item.color;
          swatch.setAttribute("aria-hidden", "true");
          const text = document.createElement("div");
          const label = document.createElement("strong");
          label.textContent = item.label;
          const description = document.createElement("span");
          description.textContent = `: ${item.description}`;
          text.append(label, description);
          row.append(swatch, text);
          list.append(row);
        });
        const noteText = document.createElement("p");
        noteText.className = "elevation-legend-note";
        noteText.textContent = "Yükselti renkleri harita tabanına göre değişebilir; açıklamalar genel coğrafi gösterim içindir.";
        content.append(list, noteText);
        toggle.addEventListener("click", () => {
          content.hidden = !content.hidden;
          toggle.setAttribute("aria-expanded", String(!content.hidden));
        });
        container.append(toggle, content);
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.disableScrollPropagation(container);
        return container;
      };
      elevationLegend.addTo(map);
      elevationLegend.getContainer().style.display = "none";

      function setElevationLegendVisible(visible) {
        const container = elevationLegend.getContainer();
        container.style.display = visible ? "" : "none";
        if (!visible) {
          container.querySelector(".elevation-legend-content").hidden = true;
          container.querySelector(".elevation-legend-toggle").setAttribute("aria-expanded", "false");
        }
      }

      function popup(title, description) {
        return `<div class="popup-title">${title}</div><p class="popup-text">${description}</p>`;
      }

      function normalizeProvinceName(name) {
        const normalized = name.toLocaleLowerCase("tr-TR").normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]/g, "");
        return ({ kmaras: "kahramanmaras", afyonkarahisar: "afyon" })[normalized] || normalized;
      }

      const soilTypesByProvince = new Map(
        Object.entries(soilProvinceTypes).map(([province, types]) => [normalizeProvinceName(province), types.split("|")])
      );

      function provinceStyle(feature) {
        const province = normalizeProvinceName(feature.properties?.name || "");
        const types = soilTypesByProvince.get(province) || [];
        const selectedType = document.getElementById("soil-place").value;
        const primaryType = types[0];
        const matches = selectedType === "all" || types.includes(selectedType);
        return {
          color: matches ? "#58472f" : "#929994",
          weight: matches ? 1.2 : .8,
          opacity: .85,
          fillColor: selectedType !== "all" && matches ? soilTypeColors[selectedType] : soilTypeColors[primaryType] || "#9ca3a0",
          fillOpacity: (matches ? (primaryType ? .68 : .12) : .12) * Number(document.getElementById("layer-opacity").value) / 100
        };
      }

      async function addSoilLayer(owner) {
        const existingLayer = dataLayers.get(owner)?.get("soil");
        if (existingLayer) {
          if (!owner.hasLayer(existingLayer) && activeLayers.has("soil")) existingLayer.addTo(owner);
          return;
        }
        try {
          if (!soilGeoJsonPromise) {
            soilGeoJsonPromise = fetch(soilBoundaryUrl).then(response => {
              if (!response.ok) throw new Error(`İl sınırları yüklenemedi (${response.status})`);
              return response.json();
            }).then(data => {
              if (data.type !== "FeatureCollection" || !Array.isArray(data.features) || !data.features.length) {
                throw new Error("İl sınırları verisi beklenen GeoJSON biçiminde değil.");
              }
              return data;
            }).catch(error => {
              soilGeoJsonPromise = null;
              throw error;
            });
          }
          const boundaries = await soilGeoJsonPromise;
          if (!activeLayers.has("soil") || dataLayers.get(owner)?.has("soil")) return;
          const layer = L.geoJSON(boundaries, {
            style: provinceStyle,
            onEachFeature: (feature, featureLayer) => {
              const province = feature.properties?.name || "İl";
              const types = soilTypesByProvince.get(normalizeProvinceName(province)) || [];
              const soilList = types.length
                ? types.map(type => `<strong>${type}:</strong> ${soilTypeDescriptions[type]}`).join("<br>")
                : "Bu eğitim listesindeki örnek bilgi yok.";
              featureLayer.bindPopup(popup(
                province === "Afyon" ? "Afyonkarahisar" : province,
                `<strong>Paylaşılan örnek topraklar:</strong><br>${soilList}<br><br><em>Bu bilgi il geneli için genelleştirilmiştir.</em>`
              )).bindTooltip(province, { sticky: true });
            }
          });
          const layers = dataLayers.get(owner) || new Map();
          layers.set("soil", layer);
          dataLayers.set(owner, layers);
          layer.addTo(owner);
          if (owner === map) {
            const missingProvinces = boundaries.features.filter(feature =>
              !soilTypesByProvince.has(normalizeProvinceName(feature.properties?.name || "")));
            if (missingProvinces.length) console.warn("Toprak eğitim verisinde il eşleşmesi bulunamadı:", missingProvinces.map(feature => feature.properties?.name));
          }
        } catch (error) {
          if (activeLayers.has("soil")) {
            note.innerHTML = "<strong>İl sınırları yüklenemedi.</strong> Toprak alanları gösterilemiyor; internet bağlantısını kontrol edip katmanı yeniden aç.";
          }
          console.error(error);
        }
      }

      function updateSoilLayerStyle() {
        forEachMap(owner => {
          const layer = dataLayers.get(owner)?.get("soil");
          if (layer) layer.setStyle(provinceStyle);
        });
        document.getElementById("soil-go").textContent = "Türü göster";
        document.getElementById("soil-go").setAttribute("aria-label", "Toprak türlerini haritada göster");
        if (activeLayers.has("soil")) note.innerHTML = notes.soil;
      }

      function createEarthquakeGroup() {
        return L.layerGroup();
      }

      function ensureWaterFocusGroup(owner) {
        if (!waterFocusGroups.has(owner)) waterFocusGroups.set(owner, L.layerGroup());
        return waterFocusGroups.get(owner);
      }

      function markWaterFocus(owner, place) {
        const group = ensureWaterFocusGroup(owner);
        group.clearLayers();
        L.circleMarker(place.center, {
          radius: 8, color: "#155e75", fillColor: "#38bdf8", fillOpacity: .95, weight: 3
        }).bindPopup(popup(
          place.name,
          "Yaklaşık konum işareti. Akarsu güzergâhı veya göl kıyısı, topografik haritada gerçek harita verisiyle gösterilir."
        )).bindTooltip(place.name, { direction: "top", offset: [0, -7] }).addTo(group);
        group.addTo(owner);
      }

      function focusWaterPlace(key) {
        const place = waterPlaces[key];
        if (!place) return;
        if (!activeLayers.has("water")) {
          const button = document.querySelector('[data-layer="water"]');
          updateLayer(button, true);
        }
        forEachMap(owner => markWaterFocus(owner, place));
        map.setView(place.center, place.zoom, { animate: false });
        note.innerHTML = `${notes.water}<br><br><strong>Harita odağı:</strong> ${place.name}.`;
      }

      function focusSoilType() {
        if (!activeLayers.has("soil")) {
          const button = document.querySelector('[data-layer="soil"]');
          updateLayer(button, true);
        }
        updateSoilLayerStyle();
        const selectedType = document.getElementById("soil-place").value;
        const matchingProvinces = Object.values(soilProvinceTypes)
          .filter(types => selectedType === "all" || types.split("|").includes(selectedType)).length;
        note.innerHTML = `${notes.soil}<br><br><strong>Seçili tür:</strong> ${selectedType === "all" ? "Tüm türler" : selectedType} · ${matchingProvinces} ilde örnek.`;
      }

      function addEarthquakeFeatures(group, features) {
        group.clearLayers();
        features.forEach(feature => {
          const [lon, lat, depth] = feature.geometry.coordinates;
          const props = feature.properties;
          const magnitude = props.mag || 0;
          const radius = Math.max(4, Math.min(11, magnitude * 2));
          L.circleMarker([lat, lon], {
            radius, color: "#b9513e", fillColor: "#e98268", fillOpacity: .65, weight: 1
          }).bindPopup(popup(
            `M ${magnitude.toFixed(1)} · ${props.place || "Konum bilgisi yok"}`,
            `${new Date(props.time).toLocaleString("tr-TR")} · Derinlik: ${depth} km. <a href="${props.url}" target="_blank" rel="noreferrer">USGS ayrıntısı</a>`
          )).addTo(group);
        });
      }

      async function loadEarthquakes() {
        const start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${start}&minlatitude=35.5&maxlatitude=42.5&minlongitude=25&maxlongitude=45.2&minmagnitude=2`;
        try {
          if (!earthquakeData) {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`USGS isteği başarısız (${response.status})`);
            earthquakeData = (await response.json()).features;
          }
          if (!activeLayers.has("earthquakes")) return;
          earthquakeGroups.forEach(group => addEarthquakeFeatures(group, earthquakeData));
        } catch (error) {
          if (activeLayers.has("earthquakes")) {
            note.innerHTML = "<strong>Deprem verisi yüklenemedi.</strong> USGS servisine şu anda ulaşılamıyor; bağlantını kontrol edip yeniden dene.";
          }
          console.error(error);
        }
      }

      function forEachMap(callback) {
        [map, ...vrMaps].forEach(callback);
      }

      const opacityControl = document.getElementById("layer-opacity");
      const opacityValue = document.getElementById("layer-opacity-value");
      opacityControl.addEventListener("input", () => {
        const opacity = Number(opacityControl.value) / 100;
        opacityValue.value = `${opacityControl.value}%`;
        opacityValue.textContent = `${opacityControl.value}%`;
        forEachMap(owner => {
          dataLayers.get(owner)?.forEach(layer => {
            if (typeof layer.setOpacity === "function") layer.setOpacity(opacity);
            if (layer === dataLayers.get(owner)?.get("soil")) layer.setStyle(provinceStyle);
          });
        });
      });

      function setMeasureMode(enabled) {
        measureMode = enabled;
        measurePoints.length = 0;
        measureGroup.clearLayers();
        const button = document.getElementById("measure-toggle");
        const message = document.getElementById("measure-status");
        button.setAttribute("aria-pressed", String(enabled));
        button.textContent = enabled ? "✕ Ölçümü bitir" : "↔ Mesafe ölç";
        message.hidden = !enabled;
        message.textContent = enabled ? "Mesafe ölçmek için haritada başlangıç noktasına dokun." : "";
      }

      document.getElementById("measure-toggle").addEventListener("click", () => {
        setMeasureMode(!measureMode);
      });
      map.on("click", event => {
        if (!measureMode) return;
        measurePoints.push(event.latlng);
        L.circleMarker(event.latlng, {
          radius: 5, color: "#fff", fillColor: "#28664d", fillOpacity: 1, weight: 2
        }).addTo(measureGroup);
        if (measurePoints.length > 1) {
          const previousPoint = measurePoints[measurePoints.length - 2];
          const segmentLength = previousPoint.distanceTo(event.latlng);
          const totalLength = measurePoints.slice(1).reduce((total, point, index) =>
            total + measurePoints[index].distanceTo(point), 0);
          L.polyline(measurePoints, { color: "#28664d", weight: 3, dashArray: "7 6" }).addTo(measureGroup);
          const formatDistance = distance => distance >= 1000
            ? `${(distance / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} km`
            : `${Math.round(distance).toLocaleString("tr-TR")} m`;
          document.getElementById("measure-status").textContent =
            `${measurePoints.length} nokta · Son parça: ${formatDistance(segmentLength)} · Toplam: ${formatDistance(totalLength)}`;
        } else {
          document.getElementById("measure-status").textContent = "Başlangıç noktası seçildi. Haritada ikinci noktaya dokun.";
        }
      });

      function updateLayerStatus() {
        const active = [...activeLayers];
        status.textContent = active.length
          ? `Türkiye — ${layerLabels[active[active.length - 1]]}`
          : selectedBase === "relief" ? "Türkiye — Yükselti kabartması"
            : selectedBase === "topographic" ? "Türkiye — Topografik harita"
              : selectedBase === "contours" ? "Türkiye — İzohips" : "Türkiye — Fiziki görünüm";
      }

      function updateLayer(button, enabled) {
        const kind = button.dataset.layer;
        const isThematicBase = kind === "water" || kind === "contours";
        if (enabled && isThematicBase && !activeLayers.has("water") && !activeLayers.has("contours")) {
          baseBeforeThematic = selectedBase;
        }
        button.classList.toggle("active", enabled);
        button.setAttribute("aria-pressed", String(enabled));
        if (enabled) {
          activeLayers.add(kind);
          note.innerHTML = notes[kind];
          if (kind === "water") {
            document.getElementById("water-focus").hidden = false;
            forEachMap(owner => {
              addDataLayer("water", owner);
            });
            focusWaterPlace(document.getElementById("water-place").value);
          } else if (kind === "soil") {
            document.getElementById("soil-focus").hidden = false;
            setElevationLegendVisible(true);
            forEachMap(owner => addDataLayer(kind, owner));
          } else {
            if (kind !== "contours") forEachMap(owner => addDataLayer(kind, owner));
          }
          if (isThematicBase) {
            const effectiveBase = activeLayers.has("contours") ? "contours" : "topographic";
            baseControl.value = effectiveBase;
            forEachMap(owner => setBaseLayer(effectiveBase, owner));
          }
          if (kind === "earthquakes") {
            loadEarthquakes();
          }
        } else {
          activeLayers.delete(kind);
          if (kind === "water") {
            forEachMap(owner => removeDataLayer("water", owner));
            forEachMap(owner => owner.removeLayer(ensureWaterFocusGroup(owner)));
            document.getElementById("water-focus").hidden = true;
          } else if (kind === "soil") {
            forEachMap(owner => removeDataLayer(kind, owner));
            document.getElementById("soil-focus").hidden = true;
            setElevationLegendVisible(false);
          } else if (kind !== "contours") {
            forEachMap(owner => removeDataLayer(kind, owner));
          }
          if (isThematicBase) {
            const effectiveBase = activeLayers.has("contours") ? "contours"
              : activeLayers.has("water") ? "topographic" : baseBeforeThematic;
            baseControl.value = effectiveBase;
            forEachMap(owner => setBaseLayer(effectiveBase, owner));
          } else {
            updateLayerStatus();
          }
          const remaining = [...activeLayers].pop();
          note.innerHTML = remaining
            ? notes[remaining]
            : "<strong>Katmanlar kapatıldı.</strong> Yeni bir harita katmanı seçerek keşfe devam et.";
        }
        updateLayerStatus();
      }

      document.querySelectorAll(".layer-option").forEach(button => {
        button.addEventListener("click", () => {
          updateLayer(button, !button.classList.contains("active"));
          if (window.matchMedia("(max-width: 820px)").matches) setLayerMenuOpen(false);
        });
      });
      document.getElementById("clear-layers").addEventListener("click", () => {
        document.querySelectorAll(".layer-option.active").forEach(button => updateLayer(button, false));
      });
      const layerMenuButton = document.getElementById("menu-toggle");
      function setLayerMenuOpen(open) {
        document.body.classList.toggle("layers-open", open);
        document.body.classList.toggle("layers-collapsed", !open);
        layerMenuButton.setAttribute("aria-expanded", String(open));
        layerMenuButton.setAttribute("aria-label", open ? "Modları ve harita katmanlarını kapat" : "Modları ve harita katmanlarını aç");
      }
      layerMenuButton.addEventListener("click", () => {
        setLayerMenuOpen(!document.body.classList.contains("layers-open"));
      });
      document.getElementById("menu-backdrop").addEventListener("click", () => setLayerMenuOpen(false));
      let isMobileMenu = window.matchMedia("(max-width: 820px)").matches;
      setLayerMenuOpen(!isMobileMenu);
      window.addEventListener("resize", () => {
        const nextIsMobileMenu = window.matchMedia("(max-width: 820px)").matches;
        if (nextIsMobileMenu !== isMobileMenu) {
          isMobileMenu = nextIsMobileMenu;
          setLayerMenuOpen(!isMobileMenu);
        }
      });
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && document.body.classList.contains("layers-open")) setLayerMenuOpen(false);
      });
      document.getElementById("water-go").addEventListener("click", () => {
        focusWaterPlace(document.getElementById("water-place").value);
      });
      document.getElementById("soil-go").addEventListener("click", () => {
        focusSoilType();
      });
      document.getElementById("soil-place").addEventListener("change", updateSoilLayerStyle);
      updateSoilLayerStyle();
      baseControl.addEventListener("change", event => {
        if (activeLayers.has("water")) {
          const waterButton = document.querySelector('[data-layer="water"]');
          updateLayer(waterButton, false);
        }
        if (activeLayers.has("contours")) {
          const contoursButton = document.querySelector('[data-layer="contours"]');
          updateLayer(contoursButton, false);
        }
        forEachMap(owner => setBaseLayer(event.target.value, owner));
      });
      function centerMap() {
        map.fitBounds(turkeyBounds, { padding: [10, 10] });
      }

      function resetMap() {
        if (!vrViewer.hidden) closeVrViewer();
        if (measureMode) setMeasureMode(false);
        document.querySelectorAll(".layer-option.active").forEach(button => updateLayer(button, false));
        if (document.body.classList.contains("bep-mode")) setBepMode(false);
        document.getElementById("water-place").selectedIndex = 0;
        document.getElementById("soil-place").value = "all";
        opacityControl.value = "80";
        opacityControl.dispatchEvent(new Event("input", { bubbles: true }));
        updateSoilLayerStyle();
        baseBeforeThematic = "relief";
        baseControl.value = "relief";
        forEachMap(owner => {
          owner.closePopup();
          setBaseLayer("relief", owner);
        });
        centerMap();
        note.innerHTML = "<strong>Harita sıfırlandı.</strong> Katmanlar, ölçüm aracı ve harita odağı sıfırlandı; görünüm tercihin korundu.";
      }
      document.getElementById("reset-map").addEventListener("click", resetMap);
      document.getElementById("locate-button").addEventListener("click", centerMap);
      document.getElementById("mission-button").addEventListener("click", openDailyMission);
      const gyroButton = document.getElementById("vr-toggle");
      const vrViewer = document.getElementById("vr-viewer");
      const vrControllerStatus = document.getElementById("vr-controller-status");
      const vrInstructions = document.querySelector(".vr-instructions");
      const joystickSettings = window.GeoAtlasJoystickSettings;
      if (!joystickSettings) throw new Error("joystick.settings.js yüklenemedi.");
      let gyroActive = false;
      let vrInitialized = false;
      let previousAlpha = null;
      let previousBeta = null;
      let previousGamma = null;
      let gyroSensorTimeout = null;
      let orientationReceived = false;
      let synchronizingMaps = false;
      let gyroAnchorCenter = null;
      let gyroAnimationFrame = null;
      let gyroTarget = null;
      let gamepadAnimationFrame = null;
      let previousGamepadFrame = 0;
      let previousGamepadId = null;
      let previousGamepadButtons = new Set();
      let gamepadIsMoving = false;
      let vrInstructionsTimeout = null;

      function initializeVrMaps() {
        if (vrInitialized) return;
        const left = L.map("vr-left-map", {
          zoomControl: false,
          minZoom: joystickSettings.zoom.min,
          maxZoom: joystickSettings.zoom.max
        })
          .setView(map.getCenter(), map.getZoom());
        const right = L.map("vr-right-map", {
          zoomControl: false,
          minZoom: joystickSettings.zoom.min,
          maxZoom: joystickSettings.zoom.max
        })
          .setView(map.getCenter(), map.getZoom());
        vrMaps.push(left, right);
        vrMaps.forEach(owner => {
          setBaseLayer(selectedBase, owner);
          earthquakeGroups.set(owner, createEarthquakeGroup());
          activeLayers.forEach(kind => addDataLayer(kind, owner));
          if (activeLayers.has("water")) {
            markWaterFocus(owner, waterPlaces[document.getElementById("water-place").value]);
          }
        });
        if (activeLayers.has("earthquakes")) loadEarthquakes();
        const allMaps = [map, ...vrMaps];
        allMaps.forEach(source => source.on("moveend", () => {
          if (synchronizingMaps) return;
          synchronizingMaps = true;
          const center = source.getCenter();
          allMaps.forEach(target => {
            if (target !== source) target.setView(center, source.getZoom(), { animate: false });
          });
          synchronizingMaps = false;
        }));
        vrInitialized = true;
      }

      function orientationHandler(event) {
        if (!gyroActive || gamepadIsMoving || !Number.isFinite(event.alpha) || !Number.isFinite(event.beta)) return;
        const gamma = Number.isFinite(event.gamma) ? event.gamma : 0;
        if (previousAlpha === null) {
          previousAlpha = event.alpha;
          previousBeta = event.beta;
          previousGamma = gamma;
          gyroAnchorCenter = map.getCenter();
          orientationReceived = true;
          window.clearTimeout(gyroSensorTimeout);
          gyroSensorTimeout = null;
          note.innerHTML = "<strong>Jiroskop açık.</strong> Başını/telefonunu sağa-sola ve yukarı-aşağı hareket ettirerek haritayı gez.";
          return;
        }
        let deltaAlpha = event.alpha - previousAlpha;
        if (deltaAlpha > 180) deltaAlpha -= 360;
        if (deltaAlpha < -180) deltaAlpha += 360;
        let horizontalDelta = deltaAlpha * .65 + (gamma - previousGamma) * .8;
        let verticalDelta = event.beta - previousBeta;
        const screenAngle = window.screen.orientation?.angle ?? window.orientation ?? 0;
        if (Math.abs(screenAngle % 180) === 90) {
          [horizontalDelta, verticalDelta] = [verticalDelta, -horizontalDelta];
        }
        horizontalDelta = Math.max(-35, Math.min(35, horizontalDelta));
        verticalDelta = Math.max(-35, Math.min(35, verticalDelta));
        const target = [
          Math.max(35.7, Math.min(42.3, gyroAnchorCenter.lat - verticalDelta * .055)),
          Math.max(25.5, Math.min(45, gyroAnchorCenter.lng + horizontalDelta * .055))
        ];
        gyroTarget = target;
        if (gyroAnimationFrame !== null) return;
        gyroAnimationFrame = requestAnimationFrame(() => {
          gyroAnimationFrame = null;
          if (!gyroActive || !gyroTarget) return;
          const center = map.getCenter();
          if (Math.abs(center.lat - gyroTarget[0]) < .0005 && Math.abs(center.lng - gyroTarget[1]) < .0005) return;
          synchronizingMaps = true;
          map.setView(gyroTarget, map.getZoom(), { animate: false });
          vrMaps.forEach(owner => owner.setView(gyroTarget, owner.getZoom(), { animate: false }));
          synchronizingMaps = false;
        });
      }

      function resetGyroscopeBaseline() {
        if (gyroAnimationFrame !== null) cancelAnimationFrame(gyroAnimationFrame);
        gyroAnimationFrame = null;
        gyroTarget = null;
        previousAlpha = null;
        previousBeta = null;
        previousGamma = null;
        gyroAnchorCenter = vrMaps.length ? vrMaps[0].getCenter() : map.getCenter();
      }

      function setVrMapView(center, zoom) {
        synchronizingMaps = true;
        map.setView(center, zoom, { animate: false });
        vrMaps.forEach(owner => owner.setView(center, zoom, { animate: false }));
        synchronizingMaps = false;
      }

      function recenterVrView() {
        const center = vrMaps.length ? vrMaps[0].getCenter() : map.getCenter();
        const zoom = vrMaps.length ? vrMaps[0].getZoom() : map.getZoom();
        resetGyroscopeBaseline();
        setVrMapView(center, zoom);
        note.innerHTML = "<strong>Yön sıfırlandı.</strong> Harita konumu korundu; telefonu yeni başlangıç yönüne göre hareket ettirebilirsin.";
      }

      document.getElementById("vr-recenter").addEventListener("click", recenterVrView);

      function setVrControllerStatus(message) {
        if (vrControllerStatus.textContent !== message) vrControllerStatus.textContent = message;
      }

      function normalizeGamepadAxis(value) {
        if (!Number.isFinite(value) || Math.abs(value) < joystickSettings.deadZone) return 0;
        return Math.sign(value) * (Math.abs(value) - joystickSettings.deadZone) / (1 - joystickSettings.deadZone);
      }

      function cycleVrLayer(direction, gamepad) {
        const layerButtons = joystickSettings.layers
          .map(layer => document.querySelector(`.layer-option[data-layer="${layer.id}"]`))
          .filter(Boolean);
        if (!layerButtons.length) return;
        const currentIndex = layerButtons.findIndex(button => button.classList.contains("active"));
        const startingIndex = currentIndex < 0 && direction < 0 ? 0 : currentIndex;
        const nextIndex = (startingIndex + direction + layerButtons.length) % layerButtons.length;
        const nextButton = layerButtons[nextIndex];

        layerButtons.forEach(button => {
          if (button !== nextButton && button.classList.contains("active")) updateLayer(button, false);
        });
        if (!nextButton.classList.contains("active")) updateLayer(nextButton, true);
        setVrControllerStatus(`Kumanda bağlı: ${gamepad.id}. Katman: ${layerLabels[nextButton.dataset.layer]}.`);
      }

      function pollVrGamepad(timestamp) {
        if (vrViewer.hidden) {
          gamepadAnimationFrame = null;
          return;
        }
        if (typeof navigator.getGamepads !== "function") {
          setVrControllerStatus("Bu tarayıcı Bluetooth kumanda girişini desteklemiyor; jiroskopu veya dokunmatiği kullan.");
          gamepadAnimationFrame = null;
          return;
        }

        const gamepads = Array.from(navigator.getGamepads() || []);
        const gamepad = gamepads.find(candidate => candidate && candidate.connected);
        if (!gamepad) {
          if (gamepadIsMoving) {
            gamepadIsMoving = false;
            resetGyroscopeBaseline();
          }
          previousGamepadId = null;
          previousGamepadButtons.clear();
          setVrControllerStatus("Kumanda bağlı değil. Telefonun Bluetooth ayarlarından eşleştir; bağlanınca burada görünür.");
          previousGamepadFrame = timestamp;
          gamepadAnimationFrame = requestAnimationFrame(pollVrGamepad);
          return;
        }

        if (gamepad.id !== previousGamepadId) {
          previousGamepadId = gamepad.id;
          previousGamepadButtons.clear();
          setVrControllerStatus(`Kumanda bağlı: ${gamepad.id}. Sol çubuk/yön tuşları haritayı kaydırır.`);
        }

        const elapsed = previousGamepadFrame
          ? Math.min((timestamp - previousGamepadFrame) / 1000, .05)
          : 0;
        previousGamepadFrame = timestamp;
        const axisX = normalizeGamepadAxis(gamepad.axes[joystickSettings.axes.horizontal]);
        const axisY = normalizeGamepadAxis(gamepad.axes[joystickSettings.axes.vertical]);
        const dpadX =
          (gamepad.buttons[joystickSettings.buttons.dpadRight]?.pressed ? 1 : 0) -
          (gamepad.buttons[joystickSettings.buttons.dpadLeft]?.pressed ? 1 : 0);
        const dpadY =
          (gamepad.buttons[joystickSettings.buttons.dpadDown]?.pressed ? 1 : 0) -
          (gamepad.buttons[joystickSettings.buttons.dpadUp]?.pressed ? 1 : 0);
        const horizontal = Math.max(-1, Math.min(1, axisX + dpadX));
        const vertical = Math.max(-1, Math.min(1, axisY + dpadY));
        const isMoving = elapsed > 0 && Boolean(horizontal || vertical);
        if (isMoving !== gamepadIsMoving) {
          gamepadIsMoving = isMoving;
          resetGyroscopeBaseline();
        }
        if (elapsed > 0 && (horizontal || vertical)) {
          const bounds = map.getBounds();
          const center = map.getCenter();
          const latitude = Math.max(joystickSettings.bounds.south, Math.min(joystickSettings.bounds.north,
            center.lat - vertical * (bounds.getNorth() - bounds.getSouth()) * joystickSettings.panSpeed * elapsed));
          const longitude = Math.max(joystickSettings.bounds.west, Math.min(joystickSettings.bounds.east,
            center.lng + horizontal * (bounds.getEast() - bounds.getWest()) * joystickSettings.panSpeed * elapsed));
          setVrMapView([latitude, longitude], map.getZoom());
        }

        const pressedButtons = new Set();
        gamepad.buttons.forEach((button, index) => {
          if (!button.pressed) return;
          pressedButtons.add(index);
          if (previousGamepadButtons.has(index)) return;
          if (index === joystickSettings.buttons.zoomIn) {
            setVrMapView(map.getCenter(), Math.min(joystickSettings.zoom.max, map.getZoom() + joystickSettings.zoom.step));
          }
          if (index === joystickSettings.buttons.zoomOut) {
            setVrMapView(map.getCenter(), Math.max(joystickSettings.zoom.min, map.getZoom() - joystickSettings.zoom.step));
          }
          if (index === joystickSettings.buttons.recenter) recenterVrView();
          if (index === joystickSettings.buttons.layerPrevious) cycleVrLayer(-1, gamepad);
          if (index === joystickSettings.buttons.layerNext) cycleVrLayer(1, gamepad);
        });
        previousGamepadButtons = pressedButtons;
        gamepadAnimationFrame = requestAnimationFrame(pollVrGamepad);
      }

      function startVrGamepadPolling() {
        if (gamepadAnimationFrame !== null) cancelAnimationFrame(gamepadAnimationFrame);
        previousGamepadFrame = 0;
        previousGamepadId = null;
        previousGamepadButtons.clear();
        gamepadIsMoving = false;
        gamepadAnimationFrame = requestAnimationFrame(pollVrGamepad);
      }

      function stopVrGamepadPolling() {
        if (gamepadAnimationFrame !== null) cancelAnimationFrame(gamepadAnimationFrame);
        gamepadAnimationFrame = null;
        previousGamepadFrame = 0;
        previousGamepadId = null;
        previousGamepadButtons.clear();
        gamepadIsMoving = false;
      }

      async function startGyroscope() {
        if (!("DeviceOrientationEvent" in window)) {
          note.innerHTML = "<strong>VR görünümü açık.</strong> Bu cihazda jiroskop algılanmadı. Haritayı parmağınla sürükleyerek inceleyebilirsin.";
          return;
        }
        if (!window.isSecureContext) {
          note.innerHTML = "<strong>VR görünümü açık.</strong> Jiroskop için siteyi HTTPS üzerinden açman gerekir. Haritayı parmağınla sürükleyebilirsin.";
          return;
        }
        try {
          if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
            const permission = await DeviceOrientationEvent.requestPermission();
            if (permission !== "granted") {
              note.innerHTML = "<strong>VR görünümü açık.</strong> Jiroskop izni verilmedi; haritayı parmağınla sürükleyebilirsin.";
              return;
            }
          }
          window.addEventListener("deviceorientation", orientationHandler);
          window.addEventListener("orientationchange", resetGyroscopeBaseline);
          window.screen.orientation?.addEventListener("change", resetGyroscopeBaseline);
          gyroActive = true;
          orientationReceived = false;
          previousAlpha = null;
          previousBeta = null;
          previousGamma = null;
          gyroAnchorCenter = null;
          note.innerHTML = "<strong>Sensör aranıyor.</strong> Hareket algılanmazsa haritayı parmağınla sürükleyebilirsin.";
          gyroSensorTimeout = window.setTimeout(() => {
            if (!gyroActive || orientationReceived) return;
            gyroActive = false;
            window.removeEventListener("deviceorientation", orientationHandler);
            window.removeEventListener("orientationchange", resetGyroscopeBaseline);
            window.screen.orientation?.removeEventListener("change", resetGyroscopeBaseline);
            note.innerHTML = "<strong>Jiroskop verisi alınamadı.</strong> Tarayıcı sensör iznini ve HTTPS bağlantısını kontrol et; haritayı parmağınla da kullanabilirsin.";
          }, 3500);
        } catch (error) {
          console.error(error);
          note.innerHTML = "<strong>Jiroskop izni alınamadı.</strong> Tarayıcı ayarlarından hareket sensörüne izin ver.";
        }
      }

      function closeVrViewer() {
        gyroActive = false;
        stopVrGamepadPolling();
        window.clearTimeout(vrInstructionsTimeout);
        vrInstructionsTimeout = null;
        vrInstructions.hidden = true;
        window.removeEventListener("deviceorientation", orientationHandler);
        window.removeEventListener("orientationchange", resetGyroscopeBaseline);
        window.screen.orientation?.removeEventListener("change", resetGyroscopeBaseline);
        window.clearTimeout(gyroSensorTimeout);
        gyroSensorTimeout = null;
        if (gyroAnimationFrame !== null) cancelAnimationFrame(gyroAnimationFrame);
        gyroAnimationFrame = null;
        gyroTarget = null;
        orientationReceived = false;
        previousAlpha = null;
        previousBeta = null;
        previousGamma = null;
        gyroAnchorCenter = null;
        if (vrInitialized) {
          synchronizingMaps = true;
          map.setView(vrMaps[0].getCenter(), vrMaps[0].getZoom(), { animate: false });
          synchronizingMaps = false;
        }
        if (screen.orientation && typeof screen.orientation.unlock === "function") screen.orientation.unlock();
        vrViewer.hidden = true;
        gyroButton.setAttribute("aria-pressed", "false");
        gyroButton.textContent = "🥽 Jiroskopla keşfet";
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(error => console.info("Tam ekrandan çıkılamadı:", error));
        }
      }

      async function openVrViewer() {
        vrViewer.hidden = false;
        vrInstructions.hidden = false;
        window.clearTimeout(vrInstructionsTimeout);
        vrInstructionsTimeout = window.setTimeout(() => {
          vrInstructions.hidden = true;
          vrInstructionsTimeout = null;
        }, 3000);
        gyroButton.setAttribute("aria-pressed", "true");
        gyroButton.textContent = "⏹ VR görünümünden çık";
        initializeVrMaps();
        requestAnimationFrame(() => vrMaps.forEach(owner => owner.invalidateSize()));
        startVrGamepadPolling();
        const gyroPermission = startGyroscope();
        if (document.documentElement.requestFullscreen) {
          try { await document.documentElement.requestFullscreen(); } catch (error) { console.info("Tam ekran kullanılamıyor:", error); }
        }
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          try {
            await screen.orientation.lock("landscape");
          } catch (error) {
            console.info("Yatay ekran yönü kilitlenemedi; portre görünümünde otomatik döndürme kullanılacak:", error);
          }
        }
        await gyroPermission;
      }

      gyroButton.addEventListener("click", () => {
        if (vrViewer.hidden) openVrViewer();
        else closeVrViewer();
      });
      document.getElementById("vr-close").addEventListener("click", closeVrViewer);
      document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !vrViewer.hidden) closeVrViewer();
      });

      const questionBanks = window.GeoAtlasData.questionBanks;
      const badgeLevels = [
        { score: 1, name: "İlk Adım", icon: "🌱" },
        { score: 3, name: "Meraklı Kaşif", icon: "🧭" },
        { score: 5, name: "Coğrafya Ustası", icon: "🏅" }
      ];
      const quizStorageKey = "atlas-correct-answers";
      const reviewStorageKey = "geoatlas-review-items-v1";
      const reviewList = document.getElementById("review-list");
      const reviewStatus = document.getElementById("review-status");
      const reviewItems = [];
      let reviewPersistenceAvailable = true;
      try {
        const savedReviewItems = JSON.parse(localStorage.getItem(reviewStorageKey) || "[]");
        if (!Array.isArray(savedReviewItems)) throw new TypeError("Tekrar listesi bir liste değil.");
        savedReviewItems.forEach(item => {
          if (item && typeof item.id === "string" && typeof item.prompt === "string" &&
              typeof item.answer === "string" && typeof item.source === "string") {
            reviewItems.push(item);
          }
        });
      } catch (error) {
        reviewPersistenceAvailable = false;
        console.error("Tekrar listesi okunamadı:", error);
      }

      function saveReviewItems() {
        try {
          localStorage.setItem(reviewStorageKey, JSON.stringify(reviewItems));
          reviewPersistenceAvailable = true;
          return true;
        } catch (error) {
          reviewPersistenceAvailable = false;
          console.error("Tekrar listesi kaydedilemedi:", error);
          return false;
        }
      }

      function renderReviewList() {
        document.getElementById("review-empty").hidden = reviewItems.length > 0;
        document.getElementById("review-clear").hidden = reviewItems.length === 0;
        reviewList.replaceChildren(...reviewItems.map(item => {
          const entry = document.createElement("li");
          entry.className = "review-item";
          const content = document.createElement("div");
          const source = document.createElement("span");
          source.className = "review-source";
          source.textContent = item.source;
          const prompt = document.createElement("p");
          prompt.className = "review-prompt";
          prompt.textContent = item.prompt;
          const answer = document.createElement("p");
          answer.className = "review-answer";
          answer.textContent = `Doğru yanıt: ${item.answer}`;
          const remove = document.createElement("button");
          remove.className = "review-remove";
          remove.type = "button";
          remove.textContent = "Listeden çıkar";
          remove.setAttribute("aria-label", `${item.prompt} sorusunu tekrar listesinden çıkar`);
          remove.addEventListener("click", () => removeReviewItem(item.id));
          content.append(source, prompt, answer);
          entry.append(content, remove);
          return entry;
        }));
        reviewStatus.textContent = reviewPersistenceAvailable
          ? `${reviewItems.length} soru tekrar listesinde.`
          : `${reviewItems.length} soru bu oturum için listelendi; tarayıcıya kaydedilemiyor.`;
      }

      function recordReviewItem(item) {
        if (!reviewItems.some(saved => saved.id === item.id)) {
          reviewItems.push(item);
          saveReviewItems();
        }
        renderReviewList();
      }

      function removeReviewItem(id) {
        const index = reviewItems.findIndex(item => item.id === id);
        if (index === -1) return;
        reviewItems.splice(index, 1);
        saveReviewItems();
        renderReviewList();
      }

      document.getElementById("review-clear").addEventListener("click", () => {
        if (!window.confirm("Tekrar listesindeki tüm sorular temizlensin mi?")) return;
        reviewItems.length = 0;
        saveReviewItems();
        renderReviewList();
      });
      renderReviewList();

      let quizPersistenceAvailable = true;
      let quizScore = 0;
      let quizIndex = 0;
      let quizAnswered = false;
      try {
        const savedScore = Number.parseInt(localStorage.getItem(quizStorageKey) || "0", 10);
        quizScore = Number.isSafeInteger(savedScore) && savedScore > 0 ? savedScore : 0;
      } catch (error) {
        quizPersistenceAvailable = false;
        console.error("Quiz ilerlemesi okunamadı:", error);
      }

      function renderQuizProgress() {
        const earnedBadges = badgeLevels.filter(badge => quizScore >= badge.score);
        document.getElementById("quiz-progress").textContent =
          `${quizScore} doğru yanıt · ${quizIndex + 1}. soru${quizPersistenceAvailable ? "" : " · İlerleme bu cihazda kaydedilemiyor."}`;
        const badgeList = document.getElementById("badge-list");
        badgeList.replaceChildren(...badgeLevels.map(badge => {
          const item = document.createElement("span");
          item.className = `quiz-badge${quizScore >= badge.score ? " earned" : ""}`;
          item.textContent = `${badge.icon} ${badge.name}${quizScore >= badge.score ? " ✓" : ` · ${badge.score} doğru`}`;
          return item;
        }));
        badgeList.setAttribute("aria-label", `Kazanılan rozetler: ${earnedBadges.length}`);
      }

      function renderQuiz() {
        const bankMode = document.body.classList.contains("bep-mode") ? "bep" : "standard";
        const bank = questionBanks[bankMode];
        const question = bank[quizIndex % bank.length];
        const reviewId = `quiz-${bankMode}-${quizIndex % bank.length}`;
        const actions = document.getElementById("quiz-actions");
        document.getElementById("quiz-question").textContent = question.question;
        document.getElementById("quiz-feedback").textContent = "";
        document.getElementById("quiz-next").hidden = true;
        actions.replaceChildren(...question.choices.map((choice, index) => {
          const button = document.createElement("button");
          button.className = "quiz-choice";
          button.type = "button";
          button.textContent = choice;
          button.addEventListener("click", () => {
            if (quizAnswered) return;
            const feedback = document.getElementById("quiz-feedback");
            if (index !== question.answer) {
              feedback.textContent = `Bir daha dene! İpucu: ${question.hint}`;
              feedback.style.color = "#a85c37";
              recordReviewItem({
                id: reviewId,
                type: "quiz",
                source: "Coğrafya soruları",
                prompt: question.question,
                answer: question.choices[question.answer]
              });
              return;
            }
            removeReviewItem(reviewId);
            quizAnswered = true;
            quizScore += 1;
            actions.querySelectorAll("button").forEach(option => { option.disabled = true; });
            const newBadge = badgeLevels.find(badge => quizScore === badge.score);
            feedback.textContent = `${question.explanation}${newBadge ? ` Yeni rozet: ${newBadge.icon} ${newBadge.name}!` : " 🎉"}`;
            feedback.style.color = "#2f7156";
            document.getElementById("quiz-next").hidden = false;
            try {
              localStorage.setItem(quizStorageKey, String(quizScore));
            } catch (error) {
              quizPersistenceAvailable = false;
              console.error("Quiz ilerlemesi kaydedilemedi:", error);
            }
            renderQuizProgress();
          });
          return button;
        }));
        quizAnswered = false;
        renderQuizProgress();
      }

      document.getElementById("quiz-next").addEventListener("click", () => {
        quizIndex += 1;
        renderQuiz();
      });
      renderQuiz();

      const studyStorageKey = "geoatlas-study-completed-v1";
      const studyGrade = document.getElementById("study-grade");
      const studyTopic = document.getElementById("study-topic");
      const studyChoices = document.getElementById("study-choices");
      const studyFeedback = document.getElementById("study-feedback");
      const completedStudies = new Set();
      let studyProgressAvailable = true;
      let activeStudy = studyTracks[0];
      let studyAnswered = false;
      try {
        const savedStudies = JSON.parse(localStorage.getItem(studyStorageKey) || "[]");
        if (Array.isArray(savedStudies)) {
          savedStudies.forEach(id => {
            if (studyTracks.some(track => track.id === id)) completedStudies.add(id);
          });
        }
      } catch (error) {
        studyProgressAvailable = false;
        console.error("Ders ilerlemesi okunamadı:", error);
      }

      function renderStudyProgress() {
        const total = studyTracks.length;
        const complete = completedStudies.size;
        document.getElementById("academy-progress-label").textContent =
          `${complete} / ${total}${studyProgressAvailable ? "" : " · kaydedilemiyor"}`;
        const progress = document.querySelector(".progress-track[role='progressbar']");
        progress.setAttribute("aria-valuemax", String(total));
        progress.setAttribute("aria-valuenow", String(complete));
        document.getElementById("academy-progress-bar").style.width = `${complete / total * 100}%`;
        document.getElementById("study-complete-chip").hidden = !completedStudies.has(activeStudy.id);
      }

      function renderStudyTrack() {
        const gradeTracks = studyTracks.filter(track => String(track.grade) === studyGrade.value);
        const previousId = studyTopic.value;
        studyTopic.replaceChildren(...gradeTracks.map(track => {
          const option = document.createElement("option");
          option.value = track.id;
          option.textContent = track.title;
          return option;
        }));
        activeStudy = gradeTracks.find(track => track.id === previousId) || gradeTracks[0];
        studyTopic.value = activeStudy.id;
        studyAnswered = false;
        document.getElementById("study-grade-chip").textContent = `${activeStudy.grade}. sınıf`;
        document.getElementById("study-subject-chip").textContent = activeStudy.subject;
        document.getElementById("study-title").textContent = activeStudy.title;
        document.getElementById("study-description").textContent = activeStudy.description;
        document.getElementById("study-objective").textContent = activeStudy.objective;
        document.getElementById("study-task").textContent = activeStudy.task;
        document.getElementById("study-question").textContent = activeStudy.question;
        studyFeedback.textContent = "";
        studyFeedback.className = "study-feedback";
        studyChoices.replaceChildren(...activeStudy.choices.map((choice, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "study-choice";
          button.textContent = choice;
          button.addEventListener("click", () => answerStudyQuestion(index));
          return button;
        }));
        renderStudyProgress();
      }

      function answerStudyQuestion(index) {
        if (studyAnswered) return;
        if (index !== activeStudy.answer) {
          studyFeedback.textContent = `Tekrar dene. İpucu: ${activeStudy.hint}`;
          studyFeedback.className = "study-feedback error";
          recordReviewItem({
            id: `study-${activeStudy.id}`,
            type: "study",
            source: `Ders rotası · ${activeStudy.title}`,
            prompt: activeStudy.question,
            answer: activeStudy.choices[activeStudy.answer]
          });
          return;
        }
        removeReviewItem(`study-${activeStudy.id}`);
        studyAnswered = true;
        studyChoices.querySelectorAll("button").forEach(button => { button.disabled = true; });
        studyFeedback.textContent = activeStudy.explanation;
        studyFeedback.className = "study-feedback success";
        if (!completedStudies.has(activeStudy.id)) {
          completedStudies.add(activeStudy.id);
          try {
            localStorage.setItem(studyStorageKey, JSON.stringify([...completedStudies]));
          } catch (error) {
            studyProgressAvailable = false;
            studyFeedback.textContent += " Bu cihazda ilerleme kaydedilemedi.";
            console.error("Ders ilerlemesi kaydedilemedi:", error);
          }
        }
        renderStudyProgress();
        updateCertificateAvailability();
      }

      studyGrade.addEventListener("change", renderStudyTrack);
      studyTopic.addEventListener("change", renderStudyTrack);
      document.getElementById("study-map-button").addEventListener("click", () => {
        document.querySelectorAll(".layer-option.active").forEach(button => {
          if (!activeStudy.layers.includes(button.dataset.layer)) updateLayer(button, false);
        });
        baseControl.value = activeStudy.base;
        baseControl.dispatchEvent(new Event("change"));
        activeStudy.layers.forEach(kind => {
          const button = document.querySelector(`[data-layer="${kind}"]`);
          if (!button.classList.contains("active")) updateLayer(button, true);
        });
        map.flyTo(activeStudy.center, activeStudy.zoom, { duration: .8 });
        document.getElementById("map-layout").scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "start"
        });
        if (window.matchMedia("(max-width: 820px)").matches) setLayerMenuOpen(false);
      });
      document.getElementById("study-reset-progress").addEventListener("click", () => {
        if (!window.confirm("Tamamlanan ders konuları bu cihazdan silinsin mi?")) return;
        completedStudies.clear();
        try {
          localStorage.removeItem(studyStorageKey);
          studyProgressAvailable = true;
          studyFeedback.textContent = "Ders ilerlemesi sıfırlandı.";
          studyFeedback.className = "study-feedback";
        } catch (error) {
          studyProgressAvailable = false;
          studyFeedback.textContent = "Ders ilerlemesi silinemedi. Tarayıcı depolama ayarlarını kontrol et.";
          studyFeedback.className = "study-feedback error";
          console.error("Ders ilerlemesi sıfırlanamadı:", error);
        }
        renderStudyProgress();
        updateCertificateAvailability();
      });
      renderStudyTrack();

      const currentDate = new Date();
      const currentDayNumber = Math.floor(Date.UTC(
        currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate()
      ) / 86400000);
      const activeDailyMission = studyTracks[currentDayNumber % studyTracks.length];
      document.getElementById("daily-mission-title").textContent =
        `Bugünün görevi · ${activeDailyMission.title}`;
      document.getElementById("daily-mission-description").textContent = activeDailyMission.task;
      document.getElementById("daily-mission-date").textContent =
        `${new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long" }).format(currentDate)} · ${activeDailyMission.grade}. sınıf`;

      function openDailyMission() {
        studyGrade.value = String(activeDailyMission.grade);
        renderStudyTrack();
        studyTopic.value = activeDailyMission.id;
        renderStudyTrack();
        document.getElementById("study-map-button").click();
      }

      const presentationStart = document.getElementById("presentation-start");
      const presentationExit = document.getElementById("presentation-exit");
      function setPresentationMode(enabled) {
        document.body.classList.toggle("presentation-mode", enabled);
        presentationStart.setAttribute("aria-pressed", String(enabled));
        presentationStart.textContent = enabled ? "Sunum modu açık" : "Öğretmen sunum modunu aç ↗";
        presentationExit.hidden = !enabled;
        if (enabled && activeStory) {
          storyPlayer.hidden = true;
          storyPlayer.classList.remove("is-floating");
          activeStory = null;
        }
        requestAnimationFrame(() => {
          map.invalidateSize();
          (enabled ? storyMapLayout : presentationStart).scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "start"
          });
        });
      }
      presentationStart.addEventListener("click", () => setPresentationMode(true));
      presentationExit.addEventListener("click", () => setPresentationMode(false));

      const printWorksheet = document.getElementById("print-worksheet");
      document.getElementById("print-lesson").addEventListener("click", () => {
        document.getElementById("print-worksheet-title").textContent =
          `${activeStudy.grade}. sınıf · ${activeStudy.title}`;
        document.getElementById("print-worksheet-description").textContent = activeStudy.description;
        document.getElementById("print-worksheet-objective").textContent = activeStudy.objective;
        document.getElementById("print-worksheet-task").textContent = activeStudy.task;
        document.getElementById("print-worksheet-question").textContent = activeStudy.question;
        document.getElementById("print-worksheet-choices").replaceChildren(...activeStudy.choices.map(choice => {
          const item = document.createElement("li");
          item.textContent = choice;
          return item;
        }));
        printWorksheet.hidden = false;
        try {
          window.print();
        } finally {
          printWorksheet.hidden = true;
        }
      });

      const mapStories = {
        river: {
          base: "topographic",
          layers: [],
          title: "Kızılırmak'ın yolculuğu",
          steps: [
            { title: "1. durak · Kaynak çevresi", description: "Kızılırmak, İç Anadolu'nun doğusundaki Kızıldağ çevresinden doğar. Kaynak alanının yükseltisini ve çevresindeki yer şekillerini incele.", center: [39.78, 37.25], zoom: 8 },
            { title: "2. durak · İç Anadolu geçişi", description: "Akarsu iç kesimlerden geçerken kollarıyla birlikte bir havza oluşturur. Yer şekillerinin akış yönü ve havza sınırı üzerindeki etkisini düşün.", center: [39.78, 35.55], zoom: 7 },
            { title: "3. durak · Bafra Deltası", description: "Kızılırmak'ın Karadeniz kıyısına ulaştığı Bafra Deltası'nda birikme şekillerini incele. Akarsu hızı ve taşıdığı malzeme deltayı nasıl etkileyebilir?", center: [41.56, 35.91], zoom: 9 }
          ]
        },
        relief: {
          base: "contours",
          layers: ["contours"],
          title: "Batıdan doğuya yükselti",
          steps: [
            { title: "1. durak · Ege kıyıları", description: "İzohipslerin aralığına bakarak kıyı çevresindeki eğim değişimini yorumla. Haritanın gösterdiği yükselti basamaklarını gözlemle.", center: [38.42, 27.15], zoom: 7 },
            { title: "2. durak · Doğu Anadolu", description: "Doğu Anadolu'daki yükselti ve engebeliliği Ege kıyılarıyla karşılaştır. Ulaşım ve yerleşme üzerindeki olası etkileri birden fazla etmenle açıkla.", center: [39.9, 41.25], zoom: 7 }
          ]
        },
        population: {
          base: "terrain",
          layers: ["population"],
          title: "Nüfus dağılışını karşılaştır",
          steps: [
            { title: "1. durak · Marmara çevresi", description: "Nüfus katmanında yoğun görünen alanları bul. İş, ulaşım, tarihî gelişim ve doğal koşulları olası etmenler olarak birlikte düşün.", center: [41.0, 29.0], zoom: 7 },
            { title: "2. durak · Doğu Anadolu", description: "Farklı bir bölgeyle karşılaştır. Harita dağılışı gösterir; tek başına neden-sonuç kanıtı değildir. Yorumunu başka veri ve kaynaklarla sınamayı unutma.", center: [39.1, 40.2], zoom: 7 }
          ]
        }
      };
      let activeStory = null;
      let activeStoryStep = 0;
      const storyPlayer = document.getElementById("story-player");
      const storyMapLayout = document.getElementById("map-layout");

      function renderStoryStep() {
        if (!activeStory) return;
        const step = activeStory.steps[activeStoryStep];
        document.getElementById("story-step-label").textContent =
          `${activeStory.title} · Durak ${activeStoryStep + 1} / ${activeStory.steps.length}`;
        document.getElementById("story-step-title").textContent = step.title;
        document.getElementById("story-step-description").textContent = step.description;
        document.getElementById("story-previous").disabled = activeStoryStep === 0;
        document.getElementById("story-next").textContent =
          activeStoryStep === activeStory.steps.length - 1 ? "Rotayı tamamla ✓" : "Sonraki durak →";
        map.flyTo(step.center, step.zoom, { duration: .8 });
      }

      document.querySelectorAll(".story-start").forEach(button => {
        button.addEventListener("click", () => {
          activeStory = mapStories[button.dataset.story];
          if (!activeStory) return;
          document.querySelectorAll(".layer-option.active").forEach(layerButton => updateLayer(layerButton, false));
          baseControl.value = activeStory.base;
          baseControl.dispatchEvent(new Event("change"));
          activeStory.layers.forEach(kind => {
            const layerButton = document.querySelector(`[data-layer="${kind}"]`);
            if (layerButton && !layerButton.classList.contains("active")) updateLayer(layerButton, true);
          });
          activeStoryStep = 0;
          storyPlayer.hidden = false;
          storyPlayer.classList.add("is-floating");
          renderStoryStep();
          storyMapLayout.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "start"
          });
          if (window.matchMedia("(max-width: 820px)").matches) setLayerMenuOpen(false);
        });
      });
      document.getElementById("story-previous").addEventListener("click", () => {
        if (!activeStory || activeStoryStep === 0) return;
        activeStoryStep -= 1;
        renderStoryStep();
      });
      document.getElementById("story-next").addEventListener("click", () => {
        if (!activeStory) return;
        if (activeStoryStep >= activeStory.steps.length - 1) {
          storyPlayer.hidden = true;
          storyPlayer.classList.remove("is-floating");
          activeStory = null;
          return;
        }
        activeStoryStep += 1;
        renderStoryStep();
      });
      document.getElementById("story-close").addEventListener("click", () => {
        storyPlayer.hidden = true;
        storyPlayer.classList.remove("is-floating");
        activeStory = null;
      });

      const pilotStorageKey = "geoatlas-pilot-scores-v1";
      const pilotTrackIds = ["location", "relief", "climate", "population", "water", "hazards", "migration", "climate-change"];
      const pilotQuestions = pilotTrackIds.map(id => studyTracks.find(track => track.id === id));
      const pilotPretestButton = document.getElementById("pilot-pretest");
      const pilotPosttestButton = document.getElementById("pilot-posttest");
      const pilotTestPanel = document.getElementById("pilot-test");
      const pilotChoices = document.getElementById("pilot-choices");
      const pilotResult = document.getElementById("pilot-result");
      const pilotProgress = { pre: null, post: null };
      let pilotPersistenceAvailable = true;
      let pilotPhase = null;
      let pilotIndex = 0;
      let pilotScore = 0;
      let pilotSelection = null;

      try {
        const savedPilot = JSON.parse(localStorage.getItem(pilotStorageKey) || "{}");
        ["pre", "post"].forEach(phase => {
          const value = savedPilot[phase];
          if (value !== null && value !== undefined) {
            if (!Number.isInteger(value) || value < 0 || value > pilotQuestions.length) {
              throw new TypeError("Ön test/son test puan kaydı geçersiz.");
            }
            pilotProgress[phase] = value;
          }
        });
      } catch (error) {
        pilotPersistenceAvailable = false;
        pilotResult.textContent = "Önceki test sonucu okunamadı; yeni sonuçlar bu oturum için kullanılabilir.";
        console.error("Ön test/son test sonuçları okunamadı:", error);
      }

      function savePilotProgress() {
        try {
          localStorage.setItem(pilotStorageKey, JSON.stringify(pilotProgress));
          pilotPersistenceAvailable = true;
          return true;
        } catch (error) {
          pilotPersistenceAvailable = false;
          console.error("Ön test/son test sonuçları kaydedilemedi:", error);
          return false;
        }
      }

      function renderPilotSummary() {
        pilotPosttestButton.disabled = pilotProgress.pre === null;
        if (pilotProgress.pre === null) {
          if (!pilotResult.textContent.includes("okunamadı")) pilotResult.textContent = "";
          return;
        }
        let summary = `Başlangıç testi: ${pilotProgress.pre} / ${pilotQuestions.length}.`;
        if (pilotProgress.post !== null) {
          const difference = pilotProgress.post - pilotProgress.pre;
          const change = difference > 0 ? `+${difference}` : String(difference);
          summary += ` Son test: ${pilotProgress.post} / ${pilotQuestions.length} (${change} doğru yanıt farkı).`;
        } else {
          summary += " Son test, öğrenme etkinliğinden sonra yapılabilir.";
        }
        if (!pilotPersistenceAvailable) summary += " Sonuçlar bu cihazda saklanamadı.";
        pilotResult.textContent = summary;
      }

      function renderPilotQuestion() {
        const question = pilotQuestions[pilotIndex];
        document.getElementById("pilot-phase-label").textContent =
          pilotPhase === "pre" ? "Başlangıç testi" : "Son test";
        document.getElementById("pilot-question-number").textContent =
          `Soru ${pilotIndex + 1} / ${pilotQuestions.length}`;
        document.getElementById("pilot-question").textContent = question.question;
        document.getElementById("pilot-feedback").textContent = "";
        document.getElementById("pilot-next").hidden = true;
        document.getElementById("pilot-next").textContent =
          pilotIndex === pilotQuestions.length - 1 ? "Testi tamamla ✓" : "Sonraki soru →";
        pilotSelection = null;
        pilotChoices.replaceChildren(...question.choices.map((choice, index) => {
          const option = document.createElement("button");
          option.type = "button";
          option.className = "pilot-choice";
          option.textContent = choice;
          option.setAttribute("aria-pressed", "false");
          option.addEventListener("click", () => {
            if (pilotSelection !== null) return;
            pilotSelection = index;
            option.setAttribute("aria-pressed", "true");
            pilotChoices.querySelectorAll("button").forEach(button => { button.disabled = true; });
            document.getElementById("pilot-feedback").textContent = "Yanıtın kaydedildi. Sonraki soruya geçebilirsin.";
            document.getElementById("pilot-next").hidden = false;
          });
          return option;
        }));
      }

      function startPilotTest(phase) {
        if (pilotQuestions.some(question => !question)) {
          pilotResult.textContent = "Test açılamadı: soru bankasında gerekli konular bulunamadı.";
          console.error("Ön test/son test soru bankası eksik.");
          return;
        }
        if (phase === "post" && pilotProgress.pre === null) return;
        if (pilotProgress[phase] !== null) {
          const prompt = phase === "pre"
            ? "Başlangıç testini yeniden yapmak, kayıtlı iki test sonucunu da değiştirecek. Devam edilsin mi?"
            : "Son test puanı yeniden hesaplanacak. Devam edilsin mi?";
          if (!window.confirm(prompt)) return;
          if (phase === "pre") pilotProgress.post = null;
          pilotProgress[phase] = null;
          savePilotProgress();
        }
        pilotPhase = phase;
        pilotIndex = 0;
        pilotScore = 0;
        pilotTestPanel.hidden = false;
        renderPilotQuestion();
        document.getElementById("pilot-question").scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          block: "center"
        });
        renderPilotSummary();
      }

      pilotPretestButton.addEventListener("click", () => startPilotTest("pre"));
      pilotPosttestButton.addEventListener("click", () => startPilotTest("post"));
      document.getElementById("pilot-next").addEventListener("click", () => {
        if (pilotSelection === null) return;
        const question = pilotQuestions[pilotIndex];
        const reviewId = `pilot-${pilotPhase}-${pilotIndex}`;
        if (pilotSelection === question.answer) {
          pilotScore += 1;
          removeReviewItem(reviewId);
        } else {
          recordReviewItem({
            id: reviewId,
            type: "pilot",
            source: `${pilotPhase === "pre" ? "Başlangıç" : "Son"} testi`,
            prompt: question.question,
            answer: question.choices[question.answer]
          });
        }
        pilotIndex += 1;
        if (pilotIndex < pilotQuestions.length) {
          renderPilotQuestion();
          return;
        }
        pilotProgress[pilotPhase] = pilotScore;
        savePilotProgress();
        pilotTestPanel.hidden = true;
        renderPilotSummary();
      });
      document.getElementById("pilot-reset").addEventListener("click", () => {
        if (!window.confirm("Bu cihazda saklanan başlangıç ve son test puanları silinsin mi?")) return;
        pilotProgress.pre = null;
        pilotProgress.post = null;
        pilotTestPanel.hidden = true;
        try {
          localStorage.removeItem(pilotStorageKey);
          pilotPersistenceAvailable = true;
          pilotResult.textContent = "Test sonuçları silindi.";
        } catch (error) {
          pilotPersistenceAvailable = false;
          pilotResult.textContent = "Test sonuçları silinemedi; tarayıcı depolama ayarlarını kontrol et.";
          console.error("Ön test/son test sonuçları silinemedi:", error);
        }
        renderPilotSummary();
      });
      renderPilotSummary();

      const bepButton = document.getElementById("bep-toggle");
      const bepAssist = document.getElementById("bep-assist");
      const themeButton = document.getElementById("theme-toggle");
      const themeStorageKey = "geoatlas-theme";
      function setDarkMode(enabled, persist = true) {
        document.body.classList.toggle("dark-mode", enabled);
        themeButton.setAttribute("aria-pressed", String(enabled));
        themeButton.setAttribute("aria-label", enabled ? "Açık modu aç" : "Karanlık modu aç");
        themeButton.innerHTML = `${enabled ? "☀" : "☾"} <span>${enabled ? "Aydınlık" : "Karanlık"}</span>`;
        document.querySelector('meta[name="theme-color"]').content = enabled ? "#17182e" : "#f5f6ff";
        if (persist) {
          try {
            localStorage.setItem(themeStorageKey, enabled ? "dark" : "light");
          } catch (error) {
            console.error("Tema tercihi kaydedilemedi:", error);
          }
        }
      }
      try {
        setDarkMode(localStorage.getItem(themeStorageKey) === "dark", false);
      } catch (error) {
        console.error("Tema tercihi okunamadı:", error);
        setDarkMode(false, false);
      }
      themeButton.addEventListener("click", () => {
        setDarkMode(!document.body.classList.contains("dark-mode"));
      });
      function setBepMode(enabled) {
        document.body.classList.toggle("bep-mode", enabled);
        bepButton.setAttribute("aria-pressed", String(enabled));
        bepButton.title = enabled
          ? "BEP görünümü açık. Kapatmak için seç."
          : "Bireyselleştirilmiş Eğitim Programı: kolay okuma ve dinleme seçenekleri";
        bepButton.innerHTML = `${enabled ? "✓ " : ""}<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3v18M5 8h14M7 8v3a5 5 0 0 0 10 0V8M4 21h16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>${enabled ? "BEP açık" : "BEP modu"}`;
        bepAssist.hidden = !enabled;
        if (!enabled && window.speechSynthesis) window.speechSynthesis.cancel();
        document.getElementById("read-aloud").setAttribute("aria-pressed", "false");
        document.getElementById("read-aloud").textContent = "🔊 Sayfayı sesli oku";
        renderQuiz();
      }
      bepButton.addEventListener("click", () => {
        setBepMode(!document.body.classList.contains("bep-mode"));
      });
      document.getElementById("read-aloud").addEventListener("click", event => {
        if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance !== "function") {
          note.innerHTML = "<strong>Sesli okuma desteklenmiyor.</strong> Bu tarayıcıda ekran okuyucuyu kullanabilirsin.";
          return;
        }
        if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          event.currentTarget.textContent = "🔊 Sayfayı sesli oku";
          event.currentTarget.setAttribute("aria-pressed", "false");
          return;
        }
        const selectors = ".intro h1, .intro-copy, .side-heading h2, .layer-help, .layer-name, .layer-desc, .source-note, .lesson h3, .lesson p, .section-heading h2, .section-heading p, .project-heading h2, .project-heading p, .project-step h3, .project-step p, .project-brief p, .learn-card h3, .learn-card p, #quiz-question, #quiz-progress, #badge-list";
        const text = [...document.querySelectorAll(selectors)].map(element => element.innerText).filter(Boolean).join(". ");
        const speech = new SpeechSynthesisUtterance(text);
        const readButton = event.currentTarget;
        speech.lang = "tr-TR";
        speech.onend = () => {
          readButton.textContent = "🔊 Sayfayı sesli oku";
          readButton.setAttribute("aria-pressed", "false");
        };
        window.speechSynthesis.speak(speech);
        event.currentTarget.textContent = "⏹ Okumayı durdur";
        event.currentTarget.setAttribute("aria-pressed", "true");
      });
      document.getElementById("riddle-button").addEventListener("click", event => {
        const answer = document.getElementById("riddle-answer");
        answer.textContent = answer.textContent ? "" : "Cevap: Karadeniz iklimi. 🌧️";
        event.currentTarget.textContent = answer.textContent ? "Gizle ↑" : "Cevabı göster →";
      });
      const conceptCards = window.GeoAtlasData.conceptCards;
      const glossarySearch = document.getElementById("glossary-search");
      const glossaryGrade = document.getElementById("glossary-grade");
      const glossaryResults = document.getElementById("glossary-results");
      const glossaryStatus = document.getElementById("glossary-status");

      function renderGlossary() {
        const query = glossarySearch.value.trim().toLocaleLowerCase("tr-TR");
        const selectedGrade = glossaryGrade.value;
        const matches = conceptCards.filter(card => {
          const grade = String(Number.parseInt(card.grade, 10));
          const text = `${card.term} ${card.grade} ${card.definition} ${card.example}`.toLocaleLowerCase("tr-TR");
          return (selectedGrade === "all" || grade === selectedGrade) && (!query || text.includes(query));
        });
        glossaryStatus.textContent = `${matches.length} / ${conceptCards.length} kavram gösteriliyor.`;
        if (!matches.length) {
          const empty = document.createElement("p");
          empty.className = "glossary-empty";
          empty.textContent = "Bu aramayla eşleşen kavram bulunamadı. Yazımı veya sınıf filtresini kontrol et.";
          glossaryResults.replaceChildren(empty);
          return;
        }
        glossaryResults.replaceChildren(...matches.map(card => {
          const article = document.createElement("article");
          article.className = "glossary-card";
          const label = document.createElement("span");
          label.className = "glossary-card-label";
          label.textContent = card.grade;
          const title = document.createElement("h3");
          title.textContent = card.term;
          const definition = document.createElement("p");
          definition.textContent = card.definition;
          const example = document.createElement("p");
          example.className = "glossary-example";
          example.textContent = `Örnek: ${card.example}`;
          article.append(label, title, definition, example);
          return article;
        }));
      }

      glossarySearch.addEventListener("input", renderGlossary);
      glossaryGrade.addEventListener("change", renderGlossary);
      renderGlossary();

      const flashcardStorageKey = "geoatlas-mastered-concepts-v1";
      const flashcardButton = document.getElementById("flashcard-card");
      const flashcardMessage = document.getElementById("flashcard-message");
      const masteredConcepts = new Set();
      let flashcardIndex = 0;
      let flashcardFlipped = false;
      let flashcardPersistenceAvailable = true;
      try {
        const savedConcepts = JSON.parse(localStorage.getItem(flashcardStorageKey) || "[]");
        if (!Array.isArray(savedConcepts)) throw new TypeError("Kavram kartı ilerlemesi bir liste değil.");
        savedConcepts.forEach(id => {
          if (conceptCards.some(card => card.id === id)) masteredConcepts.add(id);
        });
      } catch (error) {
        flashcardPersistenceAvailable = false;
        console.error("Kavram kartı ilerlemesi okunamadı:", error);
      }

      function renderFlashcard() {
        const card = conceptCards[flashcardIndex];
        document.getElementById("flashcard-grade").textContent = card.grade;
        document.getElementById("flashcard-term").textContent = card.term;
        document.getElementById("flashcard-definition").textContent = card.definition;
        document.getElementById("flashcard-example").textContent = `Örnek: ${card.example}`;
        document.getElementById("flashcard-front").setAttribute("aria-hidden", String(flashcardFlipped));
        document.getElementById("flashcard-back").setAttribute("aria-hidden", String(!flashcardFlipped));
        flashcardButton.classList.toggle("is-flipped", flashcardFlipped);
        flashcardButton.setAttribute("aria-pressed", String(flashcardFlipped));
        document.getElementById("flashcard-flip").setAttribute("aria-pressed", String(flashcardFlipped));
        document.getElementById("flashcard-flip").textContent = flashcardFlipped ? "↻ Kavrama dön" : "↻ Tanımı göster";
        document.getElementById("flashcard-position").textContent = `Kart ${flashcardIndex + 1} / ${conceptCards.length}`;
        document.getElementById("flashcard-mastered-count").textContent = `${masteredConcepts.size} / ${conceptCards.length} öğrenildi`;
        const progress = document.getElementById("flashcard-progress");
        progress.max = conceptCards.length;
        progress.value = masteredConcepts.size;
        progress.setAttribute("aria-valuetext", `${masteredConcepts.size} / ${conceptCards.length} kavram öğrenildi`);
        const masterButton = document.getElementById("flashcard-master");
        masterButton.disabled = masteredConcepts.has(card.id);
        masterButton.textContent = masterButton.disabled ? "✓ Bu kavram öğrenildi" : "✓ Bu kavramı öğrendim";
      }

      function moveFlashcard(direction) {
        flashcardIndex = (flashcardIndex + direction + conceptCards.length) % conceptCards.length;
        flashcardFlipped = false;
        renderFlashcard();
      }

      flashcardButton.addEventListener("click", () => {
        flashcardFlipped = !flashcardFlipped;
        renderFlashcard();
      });
      document.getElementById("flashcard-flip").addEventListener("click", () => {
        flashcardFlipped = !flashcardFlipped;
        renderFlashcard();
      });
      document.getElementById("flashcard-previous").addEventListener("click", () => moveFlashcard(-1));
      document.getElementById("flashcard-next").addEventListener("click", () => moveFlashcard(1));
      document.getElementById("flashcard-master").addEventListener("click", () => {
        const card = conceptCards[flashcardIndex];
        masteredConcepts.add(card.id);
        try {
          localStorage.setItem(flashcardStorageKey, JSON.stringify([...masteredConcepts]));
          flashcardPersistenceAvailable = true;
          flashcardMessage.textContent = `${card.term} öğrenildi ve bu cihazda kaydedildi.`;
        } catch (error) {
          flashcardPersistenceAvailable = false;
          flashcardMessage.textContent = `${card.term} bu oturum için işaretlendi; cihazda kaydedilemedi.`;
          console.error("Kavram kartı ilerlemesi kaydedilemedi:", error);
        }
        flashcardIndex = (flashcardIndex + 1) % conceptCards.length;
        flashcardFlipped = false;
        renderFlashcard();
        updateCertificateAvailability();
        if (!flashcardPersistenceAvailable) {
          flashcardMessage.textContent = "İlerleme bu oturum için tutuluyor ancak cihazda kaydedilemiyor.";
        }
      });
      document.getElementById("flashcard-reset").addEventListener("click", () => {
        if (!window.confirm("Öğrenildi olarak işaretlenen kavram kartları sıfırlansın mı?")) return;
        masteredConcepts.clear();
        try {
          localStorage.removeItem(flashcardStorageKey);
          flashcardPersistenceAvailable = true;
          flashcardMessage.textContent = "Kavram kartı ilerlemesi sıfırlandı.";
        } catch (error) {
          flashcardPersistenceAvailable = false;
          flashcardMessage.textContent = "İlerleme sıfırlanamadı; tarayıcı depolama ayarlarını kontrol et.";
          console.error("Kavram kartı ilerlemesi sıfırlanamadı:", error);
        }
        renderFlashcard();
        updateCertificateAvailability();
      });
      renderFlashcard();
      if (!flashcardPersistenceAvailable) {
        flashcardMessage.textContent = "Tarayıcı depolaması okunamadı; kavram ilerlemesi cihazda kaydedilemiyor.";
      }

      const certificateDocument = document.getElementById("certificate-document");
      const certificateName = document.getElementById("certificate-name");
      const certificatePrintButton = document.getElementById("certificate-print");
      const certificateDownloadButton = document.getElementById("certificate-download");

      function updateCertificateAvailability() {
        const allStudiesComplete = completedStudies.size === studyTracks.length;
        const allConceptsMastered = masteredConcepts.size === conceptCards.length;
        const eligible = allStudiesComplete || allConceptsMastered;
        certificatePrintButton.disabled = !eligible;
        certificateDownloadButton.disabled = !eligible;
        document.getElementById("certificate-status").textContent = eligible
          ? `Başarı belgen hazır: ${allStudiesComplete ? "16 konuyu" : "tüm kavram kartlarını"} tamamladın.`
          : `Belge için 16 konunun ${completedStudies.size} tanesini veya ${conceptCards.length} kavram kartının tamamını bitir.`;
        populateCertificate();
      }
      updateCertificateAvailability();

      function certificateDetails() {
        const allStudiesComplete = completedStudies.size === studyTracks.length;
        const allConceptsMastered = masteredConcepts.size === conceptCards.length;
        const achievement = allStudiesComplete
          ? "GeoAtlas'ın 16 konuluk ders rotasını başarıyla tamamlayarak coğrafi düşünme ve harita okuryazarlığı yolculuğunda gösterdiği emek için verilmiştir."
          : allConceptsMastered
            ? "GeoAtlas'ın kavram kartları koleksiyonunu tamamlayarak coğrafi düşünme ve harita okuryazarlığı yolculuğunda gösterdiği emek için verilmiştir."
            : "Coğrafyaya duyduğu merak, öğrenme azmi ve dünyayı haritalar üzerinden keşfetme çabası için takdim edilmiştir.";
        return {
          name: certificateName.value.trim() || "Öğrenci",
          achievement,
          date: new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" }).format(new Date())
        };
      }

      function populateCertificate() {
        const details = certificateDetails();
        document.getElementById("certificate-recipient").textContent = details.name;
        document.getElementById("certificate-description").textContent = details.achievement;
        document.getElementById("certificate-date").textContent = details.date;
        return details;
      }
      certificateName.addEventListener("input", populateCertificate);

      certificatePrintButton.addEventListener("click", () => {
        if (certificatePrintButton.disabled) return;
        populateCertificate();
        certificateDocument.hidden = false;
        document.body.classList.add("certificate-print");
        window.print();
      });
      window.addEventListener("afterprint", () => {
        certificateDocument.hidden = true;
        document.body.classList.remove("certificate-print");
      });
      certificateDownloadButton.addEventListener("click", () => {
        if (certificateDownloadButton.disabled) return;
        populateCertificate();
        const certificateCopy = certificateDocument.cloneNode(true);
        certificateCopy.hidden = false;
        const certificateMarkup = certificateCopy.outerHTML;
        const html = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GeoAtlas Başarı Belgesi</title>
<style>
@page{size:A4 landscape;margin:9mm}*{box-sizing:border-box}html{background:#f7f3e8}body{margin:0;color:#263d3b;font:14px/1.6 Georgia,"Times New Roman",serif}.print-certificate{display:block}.certificate-sheet{position:relative;display:flex;min-height:180mm;flex-direction:column;align-items:center;justify-content:center;padding:15mm 20mm;overflow:hidden;border:1px solid #d6c9a9;background:#f7f3e8;text-align:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}.certificate-sheet:before{position:absolute;inset:4mm;border:1px solid #a48144;border-radius:4mm;content:"";pointer-events:none}.certificate-art{position:absolute;inset:0;width:100%;height:100%;opacity:.8}.certificate-sheet>:not(.certificate-art){position:relative;z-index:1}.certificate-brand{margin:1mm 0;color:#386e69;font:800 9pt Arial,sans-serif;letter-spacing:3px}.certificate-brand span{color:#c69b50}.certificate-seal{position:relative;display:grid;width:17mm;height:17mm;place-items:center;margin:4mm auto 2mm;border:1px solid #c69b50;border-radius:50%;color:#ae8541}.certificate-seal:before,.certificate-seal:after{position:absolute;width:23mm;height:1px;background:#c69b50;content:""}.certificate-seal:after{transform:rotate(90deg)}.certificate-seal span{font-size:20pt}.certificate-kicker{margin:1mm 0;color:#9f7041;font:800 8pt Arial,sans-serif;letter-spacing:4px}.certificate-sheet h1{margin:1mm 0;color:#263d3b;font:600 34pt/1.15 Georgia,"Times New Roman",serif}.certificate-awarded{margin:1mm 0 0;color:#667873;font:italic 10pt Georgia,serif}.certificate-recipient{margin:1mm 0 2mm;color:#386e69;font:700 25pt/1.25 Arial,sans-serif}.certificate-description{max-width:200mm;margin:1mm auto 4mm;color:#4c605b;font:12pt/1.6 Georgia,serif}.certificate-footer{display:flex;width:min(230mm,100%);justify-content:space-between;gap:8mm;margin-top:1mm;padding-top:3mm;border-top:1px solid #8b9b8b;text-align:left}.certificate-footer>div{display:grid;gap:1mm}.certificate-footer span{color:#77877e;font:800 7pt Arial,sans-serif;letter-spacing:1.7px}.certificate-footer strong{color:#344d48;font:600 9pt Arial,sans-serif}.certificate-signature{text-align:right}.certificate-signature-line{display:block;height:8mm;border-bottom:1px solid #344d48}.certificate-note{margin:3mm 0 0;color:#71817a;font:7pt Arial,sans-serif}@media screen{body{padding:20px;background:#efeee8}.print-certificate{max-width:1100px;margin:auto}.certificate-sheet{min-height:520px;border-radius:20px;box-shadow:0 16px 40px #313f3521}.certificate-sheet:before{inset:14px;border-radius:13px}}@media print{body{background:#f7f3e8}.certificate-sheet{min-height:180mm;border-radius:0}}
</style></head><body>${certificateMarkup}</body></html>`;
        const standaloneHtml = html.replace("</head>", `<base href="${new URL(".", window.location.href).href}"><style>
.certificate-sheet{border:2px solid #d1ad66;background:#102747}
.certificate-sheet:before{inset:4mm;border:1px solid rgba(255,232,183,.8);border-radius:3mm}
.certificate-sheet:after{position:absolute;z-index:0;inset:9% 9%;border:2px solid #c69b50;border-radius:4mm;background:rgba(255,252,245,.76);box-shadow:0 12px 40px rgba(10,23,41,.24);content:"";pointer-events:none}
.certificate-art{object-fit:cover;opacity:1}
</style></head>`);
        const url = URL.createObjectURL(new Blob([standaloneHtml], { type: "text/html;charset=utf-8" }));
        const download = document.createElement("a");
        download.href = url;
        download.download = "GeoAtlas-basari-belgesi.html";
        download.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      const mapGameTargets = [
        { name: "Tuz Gölü", coordinates: [38.75, 33.35] },
        { name: "Bafra Deltası", coordinates: [41.56, 35.9] },
        { name: "Van Gölü", coordinates: [38.6563, 42.8074] },
        { name: "Ağrı Dağı", coordinates: [39.7, 44.3] },
        { name: "Kapadokya", coordinates: [38.65, 34.85] },
        { name: "Uludağ", coordinates: [40.07, 29.22] },
        { name: "Dalyan Deltası", coordinates: [36.83, 28.63] }
      ];
      const mapGameDuration = 60;
      const mapGameRounds = 5;
      const mapGameStart = document.getElementById("map-game-start");
      const mapGamePrompt = document.getElementById("map-game-prompt");
      const mapGameStatus = document.getElementById("map-game-status");
      const mapGameLayers = L.layerGroup().addTo(map);
      let mapGameActive = false;
      let mapGameOrder = [];
      let mapGameIndex = 0;
      let mapGameScore = 0;
      let mapGameDeadline = 0;
      let mapGameTimer = 0;
      let mapGameNextRound = 0;
      let mapGameHadQuestionsLayer = false;

      function renderMapGameStatus(seconds) {
        mapGameStatus.textContent = `Süre: ${seconds} sn · Puan: ${mapGameScore} · ${Math.min(mapGameIndex + 1, mapGameRounds)} / ${mapGameRounds} hedef`;
      }

      function finishMapGame(message) {
        mapGameActive = false;
        window.clearInterval(mapGameTimer);
        window.clearTimeout(mapGameNextRound);
        mapGameStart.disabled = false;
        mapGameStart.textContent = "Yeniden oyna ↻";
        mapGamePrompt.textContent = `${message} Toplam puanın: ${mapGameScore}.`;
        mapGameStatus.textContent = `Oyun tamamlandı · ${mapGameScore} puan`;
        if (mapGameHadQuestionsLayer) {
          const questionsButton = document.querySelector('[data-layer="questions"]');
          if (questionsButton && !activeLayers.has("questions")) updateLayer(questionsButton, true);
          mapGameHadQuestionsLayer = false;
        }
      }

      function showNextMapGameTarget() {
        if (!mapGameActive || mapGameIndex >= mapGameRounds) {
          finishMapGame("Harika, beş hedefi de buldun!");
          return;
        }
        mapGameLayers.clearLayers();
        const target = mapGameOrder[mapGameIndex];
        mapGamePrompt.textContent = `${target.name} nerede? Haritaya tıkla!`;
        renderMapGameStatus(Math.max(0, Math.ceil((mapGameDeadline - Date.now()) / 1000)));
      }

      mapGameStart.addEventListener("click", () => {
        window.clearInterval(mapGameTimer);
        window.clearTimeout(mapGameNextRound);
        const shuffledTargets = [...mapGameTargets];
        for (let index = shuffledTargets.length - 1; index > 0; index -= 1) {
          const randomIndex = Math.floor(Math.random() * (index + 1));
          [shuffledTargets[index], shuffledTargets[randomIndex]] =
            [shuffledTargets[randomIndex], shuffledTargets[index]];
        }
        mapGameOrder = shuffledTargets.slice(0, mapGameRounds);
        mapGameIndex = 0;
        mapGameScore = 0;
        mapGameDeadline = Date.now() + mapGameDuration * 1000;
        mapGameActive = true;
        if (measureMode) setMeasureMode(false);
        mapGameHadQuestionsLayer = activeLayers.has("questions");
        if (mapGameHadQuestionsLayer) {
          const questionsButton = document.querySelector('[data-layer="questions"]');
          if (questionsButton) updateLayer(questionsButton, false);
        }
        ["water", "contours"].forEach(kind => {
          if (!activeLayers.has(kind)) return;
          const button = document.querySelector(`[data-layer="${kind}"]`);
          if (button) updateLayer(button, false);
        });
        baseBeforeThematic = "terrain";
        baseControl.value = "terrain";
        forEachMap(owner => setBaseLayer("terrain", owner));
        map.fitBounds(turkeyBounds, { padding: [10, 10] });
        mapGameLayers.clearLayers();
        mapGameStart.disabled = true;
        mapGameStart.textContent = "Haritaya tıkla…";
        showNextMapGameTarget();
        mapGameTimer = window.setInterval(() => {
          const seconds = Math.max(0, Math.ceil((mapGameDeadline - Date.now()) / 1000));
          renderMapGameStatus(seconds);
          if (seconds === 0) finishMapGame("Süre doldu.");
        }, 1000);
      });
      map.on("click", event => {
        if (!mapGameActive || Date.now() >= mapGameDeadline) return;
        const target = mapGameOrder[mapGameIndex];
        const targetPoint = L.latLng(target.coordinates[0], target.coordinates[1]);
        const distanceKm = event.latlng.distanceTo(targetPoint) / 1000;
        const points = Math.max(0, Math.round(1000 * (1 - distanceKm / 500)));
        mapGameScore += points;
        L.polyline([event.latlng, targetPoint], {
          color: "#6554e8", weight: 3, dashArray: "6 7", interactive: false
        }).addTo(mapGameLayers);
        L.circleMarker(targetPoint, {
          radius: 9, color: "#fff", weight: 3, fillColor: "#ff725e", fillOpacity: 1, interactive: false
        }).bindTooltip(target.name, {
          permanent: true, direction: "top", offset: [0, -10], className: "map-game-marker-label"
        }).addTo(mapGameLayers);
        L.circleMarker(event.latlng, {
          radius: 6, color: "#fff", weight: 2, fillColor: "#6554e8", fillOpacity: 1, interactive: false
        }).addTo(mapGameLayers);
        mapGamePrompt.textContent = `${target.name}: ${Math.round(distanceKm)} km uzakta · +${points} puan.`;
        mapGameIndex += 1;
        renderMapGameStatus(Math.max(0, Math.ceil((mapGameDeadline - Date.now()) / 1000)));
        if (mapGameIndex >= mapGameRounds) {
          finishMapGame("Harika, beş hedefi de buldun!");
        } else {
          mapGameNextRound = window.setTimeout(showNextMapGameTarget, 1100);
        }
      });

      map.on("moveend", () => {
        if (synchronizingMaps || !vrInitialized) return;
        synchronizingMaps = true;
        const center = map.getCenter();
        vrMaps.forEach(owner => owner.setView(center, map.getZoom(), { animate: false }));
        synchronizingMaps = false;
      });
      document.addEventListener("fullscreenchange", () => {
        if (!vrViewer.hidden) requestAnimationFrame(() => vrMaps.forEach(owner => owner.invalidateSize()));
      });
      const revealTargets = [...document.querySelectorAll(".reveal")];
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
        revealTargets.forEach(target => target.classList.add("is-visible"));
      } else {
        document.body.classList.add("motion-ready");
        const revealObserver = new IntersectionObserver((entries, observer) => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        }, { threshold: 0.12 });
        revealTargets.forEach(target => revealObserver.observe(target));
      }
      map.fitBounds(turkeyBounds, { padding: [10, 10] });
      const installButton = document.getElementById("install-app");
      const pwaStatus = document.getElementById("pwa-status");
      let pendingInstallPrompt = null;
      window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        pendingInstallPrompt = event;
        installButton.hidden = false;
      });
      installButton.addEventListener("click", async () => {
        if (!pendingInstallPrompt) return;
        pendingInstallPrompt.prompt();
        await pendingInstallPrompt.userChoice;
        pendingInstallPrompt = null;
        installButton.hidden = true;
      });
      window.addEventListener("appinstalled", () => {
        installButton.hidden = true;
        pwaStatus.textContent = "GeoAtlas uygulama olarak yüklendi.";
      });
      if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
        navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready).then(() => {
          pwaStatus.textContent = navigator.onLine
            ? "Çevrimdışı ders, kart ve test erişimi etkin."
            : "Çevrimdışı öğrenme içeriği hazır.";
        }).catch(error => {
          pwaStatus.textContent = "Çevrimdışı içerik kaydedilemedi. Sayfayı HTTPS veya localhost üzerinden aç.";
          console.error("Service worker kaydedilemedi:", error);
        });
      } else {
        pwaStatus.textContent = "Çevrimdışı kurulum için sayfayı HTTPS veya localhost üzerinden aç.";
      }
      window.addEventListener("offline", () => {
        pwaStatus.textContent = "Çevrimdışısın. Kaydedilmiş ders, kart ve test içerikleri kullanılabilir.";
      });
      window.addEventListener("online", () => {
        pwaStatus.textContent = "Tekrar çevrimiçisin.";
      });
    })();