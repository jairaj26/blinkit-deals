/*!
 * Blinkit Deal Hunter & Scout Suite v3.6
 * https://github.com/jairaj26/blinkit-deals
 *
 * Copyright (c) 2026 Jairaj Munirathnam (https://github.com/jairaj26)
 * Released under the MIT License.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * Features:
 * - Server-side discount_desc sorting with 59% early-exit cutoff for lightning-fast crawls.
 * - 1-Click Popular Keyword chips (15 essential categories) fetching max 3 pages.
 * - ⚡ Scan All Deals: Mega Scout strictly fetching Page 1 of 25 essential categories with 2x auto-retry.
 * - In-memory session caching scoped by location with separate search & scout caches.
 * - Responsive 5-column desktop and 3-column mobile grid with clickable product cards.
 * - Results tab opens strictly AFTER products are fetched, deduplicated, and sorted.
 * - Graceful cancellation: displays partial deals collected if stopped mid-scan.
 */
(function () {
  "use strict";

  const ROOT_ID = "bk-deal-hunter";
  const isBlinkitHost = () => /(^|\.)blinkit\.com$/i.test(location.hostname);
  const existing = document.getElementById(ROOT_ID);
  if (existing) {
    if (typeof existing._toggle === "function") {
      existing._toggle();
      return;
    }
    const root = existing.shadowRoot && existing.shadowRoot.getElementById("root");
    if (root) {
      const wasOpen = root.classList.contains("open");
      root.classList.toggle("open", !wasOpen);
      if (!wasOpen) {
        const kw = existing.shadowRoot.getElementById("kw-input");
        if (kw) kw.focus();
      }
      return;
    }
    existing.remove();
  }
  ["blinkit-sort-tester-container", "dh-overlay"].forEach((id) => document.getElementById(id)?.remove());

  // ---------- Context (100% Dynamic Location from Blinkit) ----------
  const cookie = (n) => {
    const m = document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)"));
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  };

  const getDynamicContext = () => {
    const pre = (window.grofers && window.grofers.PRELOADED_STATE && window.grofers.PRELOADED_STATE.data) || {};
    const loc = pre.location || {};
    const preCoords = loc.coords || {};

    let storageCoords = {}, storageLocality = "";
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /location|address|coords|user_loc/i.test(k)) {
          try {
            const val = JSON.parse(localStorage.getItem(k));
            if (val && typeof val === "object") {
              if (!(storageCoords.lat && storageCoords.lon)) {
                if (val.lat && val.lon) storageCoords = val;
                else if (val.coords && val.coords.lat && val.coords.lon) storageCoords = val.coords;
              }
              if (!storageLocality) {
                const candLoc = val.display_address || val.name || val.locality || val.cityName || val.area;
                if (candLoc && typeof candLoc === "string" && !/^\d+$/.test(candLoc.trim())) {
                  storageLocality = candLoc.trim();
                }
              }
            }
          } catch (_) {}
        }
      }
    } catch (_) {}

    const lat = preCoords.lat || cookie("gr_1_lat") || storageCoords.lat || "";
    const lon = preCoords.lon || cookie("gr_1_lon") || storageCoords.lon || "";

    // City ID numbers (like '3' for Bangalore) must be rejected
    const isValidLocality = (str) => {
      if (!str || typeof str !== "string") return false;
      const s = str.trim();
      return s.length >= 2 && !/^\d+$/.test(s);
    };

    const candidates = [
      loc.display_address,
      loc.name,
      loc.locality_name,
      loc.area_name,
      loc.cityName,
      loc.city_name,
      loc.locality,
      cookie("gr_1_display_address"),
      cookie("gr_1_locality_name"),
      cookie("gr_1_city_name"),
      storageLocality,
    ];

    let locality = "";
    for (const cand of candidates) {
      if (isValidLocality(cand)) {
        locality = cand.trim();
        break;
      }
    }

    if (!locality) {
      try {
        const domEl = document.querySelector('header [class*="location"], [class*="LocationBar"], [class*="location-box"]');
        if (domEl && isValidLocality(domEl.textContent)) {
          locality = domEl.textContent.trim().split("\n")[0].slice(0, 30);
        }
      } catch (_) {}
    }

    const chainId = String(pre.chainId || cookie("gr_1_chain_id") || "").trim();

    return {
      lat: String(lat || ""),
      lon: String(lon || ""),
      locality: locality || (lat && lon ? (chainId ? "Store " + chainId : "Selected Location") : "Location not set"),
      chainId: chainId,
      detected: !!(lat && lon),
    };
  };

  let CTX = getDynamicContext();

  const TAXONOMY = [
  {
    "name": "Baby Care",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMzk=",
    "groupings": [
      {
        "id": 46757,
        "name": "Diaper & Wipes"
      },
      {
        "id": 20667,
        "name": "Baby Food"
      },
      {
        "id": 11683,
        "name": "Baby Shampoo & Soaps"
      },
      {
        "id": 11682,
        "name": "Skin & Hair Care"
      },
      {
        "id": 11686,
        "name": "Feeding Essentials"
      },
      {
        "id": 46758,
        "name": "Clothes & Accessories"
      },
      {
        "id": 11687,
        "name": "Health &  Hygiene"
      },
      {
        "id": 11688,
        "name": "Baby Oral Care"
      },
      {
        "id": 11689,
        "name": "Baby Toys & Gifts"
      },
      {
        "id": 628097,
        "name": "Baby Gear"
      },
      {
        "id": 814811,
        "name": "Mom Care Needs"
      }
    ]
  },
  {
    "name": "Bath & Body",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDY=",
    "groupings": [
      {
        "id": 679509,
        "name": "Bathing Soaps"
      },
      {
        "id": 723321,
        "name": "Shower Gels & Scrubs"
      },
      {
        "id": 11650,
        "name": "Oral Care"
      },
      {
        "id": 11658,
        "name": "Handwash"
      },
      {
        "id": 174026,
        "name": "Fragrance & Talc"
      },
      {
        "id": 12739,
        "name": "Bath Accessories"
      },
      {
        "id": 12011,
        "name": "Shampoo"
      },
      {
        "id": 12012,
        "name": "Conditioner"
      },
      {
        "id": 209068,
        "name": "Face Cleaning"
      },
      {
        "id": 209073,
        "name": "Body Lotions & Oils"
      },
      {
        "id": 887335,
        "name": "Body Treatment & Roll On"
      },
      {
        "id": 18689,
        "name": "Bath & Beauty Gifts"
      }
    ]
  },
  {
    "name": "Beauty & Cosmetics",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDE=",
    "groupings": [
      {
        "id": 11672,
        "name": "Lipstick & Gloss "
      },
      {
        "id": 11671,
        "name": "Cleansers & Toners"
      },
      {
        "id": 11675,
        "name": "Foundation & Compact"
      },
      {
        "id": 22980,
        "name": "Blush & Highlighter"
      },
      {
        "id": 11676,
        "name": "Primer & Concealer"
      },
      {
        "id": 11673,
        "name": "Kajal & Eyeliners"
      },
      {
        "id": 11911,
        "name": "Bindi, Bangles & Others"
      },
      {
        "id": 11674,
        "name": "Nail Paints & Accessories"
      },
      {
        "id": 13642,
        "name": "Beauty Accessories"
      },
      {
        "id": 628082,
        "name": "Bath & Beauty Gifts"
      },
      {
        "id": 128500,
        "name": "Beauty E-Card"
      }
    ]
  },
  {
    "name": "Feminine Hygiene",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDA=",
    "groupings": [
      {
        "id": 12237,
        "name": "Sanitary Pads"
      },
      {
        "id": 11677,
        "name": "Tampons & Menstrual Cups"
      },
      {
        "id": 12238,
        "name": "Period Panty"
      },
      {
        "id": 11680,
        "name": "Period Pain Relief"
      },
      {
        "id": 11678,
        "name": "Intimate Wash & Wipes"
      },
      {
        "id": 12239,
        "name": "Hair Removal"
      },
      {
        "id": 11679,
        "name": "Mom Care"
      }
    ]
  },
  {
    "name": "Hair",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDU=",
    "groupings": [
      {
        "id": 12014,
        "name": "Shampoo"
      },
      {
        "id": 12015,
        "name": "Conditioner"
      },
      {
        "id": 135472,
        "name": "Hair Colour"
      },
      {
        "id": 12016,
        "name": "Hair Colour"
      },
      {
        "id": 11659,
        "name": "Hair Oil & Cream"
      },
      {
        "id": 135473,
        "name": "Hair Serums"
      },
      {
        "id": 11660,
        "name": "Hair Serum"
      },
      {
        "id": 11661,
        "name": "Hair Styling"
      },
      {
        "id": 12018,
        "name": "Appliances"
      },
      {
        "id": 11662,
        "name": "Hair Accessories"
      }
    ]
  },
  {
    "name": "Health & Pharma",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMzI=",
    "groupings": [
      {
        "id": 532514,
        "name": "Fever & Pain Relief"
      },
      {
        "id": 556584,
        "name": "Cough, Cold & Flu"
      },
      {
        "id": 11698,
        "name": "Masks & Sanitizers"
      },
      {
        "id": 531928,
        "name": "Stomach & Digestive Care"
      },
      {
        "id": 11695,
        "name": "Protein Supplements"
      },
      {
        "id": 11694,
        "name": "Vitamins & Supplements"
      },
      {
        "id": 534592,
        "name": "Derma Medicines"
      },
      {
        "id": 534549,
        "name": "Bandaid & Wound Care"
      },
      {
        "id": 534595,
        "name": "Eye & Ear Care"
      },
      {
        "id": 11697,
        "name": "Adult Diapers"
      },
      {
        "id": 766707,
        "name": "Health & Ortho Supports"
      },
      {
        "id": 534594,
        "name": "Gynaecology Medicines"
      },
      {
        "id": 556595,
        "name": "Oral Care"
      },
      {
        "id": 534591,
        "name": "Diabetes Medicines"
      },
      {
        "id": 534587,
        "name": "Heart Medicines"
      },
      {
        "id": 534593,
        "name": "Neuro Medicines"
      },
      {
        "id": 627432,
        "name": "Hangover Cure"
      },
      {
        "id": 128505,
        "name": "Health & Wellness E-Cards"
      }
    ]
  },
  {
    "name": "Sexual Wellness",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMzA=",
    "groupings": [
      {
        "id": 12241,
        "name": "Massagers"
      },
      {
        "id": 12240,
        "name": "Condoms"
      },
      {
        "id": 11699,
        "name": "Lubricants"
      },
      {
        "id": 11748,
        "name": "Enhancers"
      },
      {
        "id": 63166,
        "name": "Adult Games"
      },
      {
        "id": 486692,
        "name": "Test Kits"
      },
      {
        "id": 557599,
        "name": "Medicines"
      }
    ]
  },
  {
    "name": "Skin & Face",
    "superCategory": "Beauty & Personal Care",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDI=",
    "groupings": [
      {
        "id": 12020,
        "name": "Sunscreen"
      },
      {
        "id": 204868,
        "name": "Face Cleaning"
      },
      {
        "id": 206263,
        "name": "Face Oil, Serum & Essence"
      },
      {
        "id": 204873,
        "name": "Face Moisturisers"
      },
      {
        "id": 204875,
        "name": "Body Lotions & Oils"
      },
      {
        "id": 204900,
        "name": "Lip & Eye Care"
      },
      {
        "id": 887330,
        "name": "Face Masks & Packs"
      },
      {
        "id": 887331,
        "name": "Toners & Mists"
      },
      {
        "id": 887332,
        "name": "Acne & Blackhead Fixers"
      },
      {
        "id": 204902,
        "name": "Men's Grooming"
      },
      {
        "id": 204891,
        "name": "Women's Grooming"
      }
    ]
  },
  {
    "name": "Atta, Rice & Dal",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNjk=",
    "groupings": [
      {
        "id": 16426,
        "name": "Atta"
      },
      {
        "id": 16431,
        "name": "Local Rice"
      },
      {
        "id": 41521,
        "name": "Rice"
      },
      {
        "id": 16423,
        "name": "Dal"
      },
      {
        "id": 16430,
        "name": "Besan, Sooji & Maida"
      },
      {
        "id": 16425,
        "name": "Rajma, Chhole & Others"
      },
      {
        "id": 874060,
        "name": "Millet & Other Flours"
      },
      {
        "id": 16427,
        "name": "Organic"
      },
      {
        "id": 31475,
        "name": "Poha, Daliya & Other Grains"
      },
      {
        "id": 885921,
        "name": "Summer Specials"
      }
    ]
  },
  {
    "name": "Bakery & Biscuits",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTQ=",
    "groupings": [
      {
        "id": 11527,
        "name": "Cookies"
      },
      {
        "id": 11528,
        "name": "Cream Biscuits"
      },
      {
        "id": 11530,
        "name": "Healthy & Digestive"
      },
      {
        "id": 11531,
        "name": "Sweet & Salty"
      },
      {
        "id": 12726,
        "name": "Glucose & Marie"
      },
      {
        "id": 12732,
        "name": "Rusks & Wafers"
      },
      {
        "id": 11529,
        "name": "Cakes & Rolls"
      },
      {
        "id": 11532,
        "name": "Baking Ingredients"
      },
      {
        "id": 11534,
        "name": "Gourmet Bakery"
      },
      {
        "id": 18679,
        "name": "Biscuit Gift Pack"
      }
    ]
  },
  {
    "name": "Chicken, Meat & Fish",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTI=",
    "groupings": [
      {
        "id": 11537,
        "name": "Chicken"
      },
      {
        "id": 24161,
        "name": "Fresh Meat"
      },
      {
        "id": 11540,
        "name": "Fish & Seafood"
      },
      {
        "id": 11543,
        "name": "Mutton"
      },
      {
        "id": 497533,
        "name": "Frozen Non-Veg Snacks"
      },
      {
        "id": 880650,
        "name": "Non Veg Spices"
      },
      {
        "id": 11538,
        "name": "Sausage, Salami & Ham"
      },
      {
        "id": 11541,
        "name": "Exotic Meat"
      },
      {
        "id": 900714,
        "name": "Fresh Marinades"
      },
      {
        "id": 11542,
        "name": "Plant Based Meat"
      },
      {
        "id": 11539,
        "name": "Eggs"
      }
    ]
  },
  {
    "name": "Dairy, Bread & Eggs",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTU=",
    "groupings": [
      {
        "id": 11591,
        "name": "Milk"
      },
      {
        "id": 11592,
        "name": "Bread & Pav"
      },
      {
        "id": 11595,
        "name": "Eggs"
      },
      {
        "id": 11593,
        "name": "Curd & Yogurt"
      },
      {
        "id": 17124,
        "name": "Cheese & Butter"
      },
      {
        "id": 109735,
        "name": "Batter"
      },
      {
        "id": 11596,
        "name": "Paneer & Tofu"
      },
      {
        "id": 183969,
        "name": "Soy Milk & More"
      },
      {
        "id": 11594,
        "name": "Lassi & Milkshakes"
      },
      {
        "id": 11598,
        "name": "Cream & Whitener"
      }
    ]
  },
  {
    "name": "Dry Fruits & Cereals",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTM=",
    "groupings": [
      {
        "id": 11599,
        "name": "Dry Fruits"
      },
      {
        "id": 11600,
        "name": "Dry Fruits Snacks"
      },
      {
        "id": 11601,
        "name": "Corn Flakes & Kids Cereals"
      },
      {
        "id": 11602,
        "name": "Muesli & Granola"
      },
      {
        "id": 11603,
        "name": "Oats & Daliya"
      },
      {
        "id": 892781,
        "name": "Dates"
      },
      {
        "id": 892782,
        "name": "Seeds"
      },
      {
        "id": 11606,
        "name": "Vermicelli & Poha"
      },
      {
        "id": 11605,
        "name": "Organic & Premium"
      },
      {
        "id": 12734,
        "name": "Dry Fruit Gift Packs"
      }
    ]
  },
  {
    "name": "Kitchenware & Appliances",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTI5ODI=",
    "groupings": [
      {
        "id": 620088,
        "name": "Bottles & Flasks"
      },
      {
        "id": 659661,
        "name": "Kitchen Accessories"
      },
      {
        "id": 620090,
        "name": "Mugs & Glasses"
      },
      {
        "id": 620091,
        "name": "Cookware & Sets"
      },
      {
        "id": 620092,
        "name": "Storage & Containers"
      },
      {
        "id": 620093,
        "name": "Barware"
      },
      {
        "id": 620094,
        "name": "Lunch Boxes"
      },
      {
        "id": 620095,
        "name": "Cutting & Chopping"
      },
      {
        "id": 578042,
        "name": "Dining & Serveware"
      },
      {
        "id": 13653,
        "name": "Kitchen Appliances"
      },
      {
        "id": 13652,
        "name": "Tissues & Disposables"
      }
    ]
  },
  {
    "name": "Oil, Ghee & Masala",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTY=",
    "groupings": [
      {
        "id": 18687,
        "name": "Oil"
      },
      {
        "id": 11585,
        "name": "Desi Ghee"
      },
      {
        "id": 92942,
        "name": "Cow Ghee"
      },
      {
        "id": 16433,
        "name": "Powdered Spices"
      },
      {
        "id": 880385,
        "name": "Non Veg Spices"
      },
      {
        "id": 11582,
        "name": "Salt, Sugar & Jaggery"
      },
      {
        "id": 17743,
        "name": "Whole Spices"
      },
      {
        "id": 895753,
        "name": "Gravy Mixes & Pastes"
      },
      {
        "id": 16419,
        "name": "Herbs & Seasoning"
      },
      {
        "id": 11590,
        "name": "Organic"
      }
    ]
  },
  {
    "name": "Vegetables & Fruits",
    "superCategory": "Grocery & Kitchen",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNzE=",
    "groupings": [
      {
        "id": 90651,
        "name": "All"
      },
      {
        "id": 11370,
        "name": "Fresh Vegetables"
      },
      {
        "id": 11371,
        "name": "Fresh Fruits"
      },
      {
        "id": 11372,
        "name": "Exotics"
      },
      {
        "id": 11373,
        "name": "Coriander & Others"
      },
      {
        "id": 11374,
        "name": "Freshly Cut & Sprouts"
      },
      {
        "id": 11375,
        "name": "Trusted Organics"
      },
      {
        "id": 18664,
        "name": "Flowers & Leaves"
      },
      {
        "id": 16398,
        "name": "Seasonal"
      },
      {
        "id": 11376,
        "name": "Frozen Veg"
      },
      {
        "id": 11377,
        "name": "Hydroponic"
      }
    ]
  },
  {
    "name": "Cleaners & Repellents",
    "superCategory": "Household Essentials",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMjc=",
    "groupings": [
      {
        "id": 11720,
        "name": "Repellents & Disinfectants"
      },
      {
        "id": 11711,
        "name": "Detergent Powder & Bars"
      },
      {
        "id": 82715,
        "name": "Liquid Detergents"
      },
      {
        "id": 11715,
        "name": "Laundry Additives"
      },
      {
        "id": 12759,
        "name": "Dishwashing Gels & Bars"
      },
      {
        "id": 12760,
        "name": "Dishwashing Accessories"
      },
      {
        "id": 11713,
        "name": "Toilet Cleaners"
      },
      {
        "id": 11714,
        "name": "Floor Cleaners"
      },
      {
        "id": 11716,
        "name": "Cleaning Tools"
      },
      {
        "id": 11718,
        "name": "Garbage Bags"
      },
      {
        "id": 11721,
        "name": "Glass, Metal Cleaners & Others"
      },
      {
        "id": 36577,
        "name": "Shoe Care"
      },
      {
        "id": 11722,
        "name": "Machine & Car Care"
      },
      {
        "id": 628094,
        "name": "Household Appliance Cleaners"
      }
    ]
  },
  {
    "name": "Electronics",
    "superCategory": "Household Essentials",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMjY=",
    "groupings": [
      {
        "id": 11728,
        "name": "Trimmers & Hair Appliances"
      },
      {
        "id": 17702,
        "name": "Earphones & Headsets"
      },
      {
        "id": 12249,
        "name": "Speakers"
      },
      {
        "id": 11723,
        "name": "Mobile & Computer"
      },
      {
        "id": 11724,
        "name": "Decorative Lights"
      },
      {
        "id": 98396,
        "name": "Chargers & Cables"
      },
      {
        "id": 12250,
        "name": "Smart Watches"
      },
      {
        "id": 628148,
        "name": "Kitchen Appliances"
      },
      {
        "id": 349680,
        "name": "Laptop & Mobile Phones"
      },
      {
        "id": 12248,
        "name": "Batteries"
      },
      {
        "id": 11726,
        "name": "Extension Cables & Accessories"
      },
      {
        "id": 11727,
        "name": "Home Appliances"
      },
      {
        "id": 118329,
        "name": "Music Instruments & Accessories"
      },
      {
        "id": 128506,
        "name": "Electronics E-Card"
      }
    ]
  },
  {
    "name": "Home & Lifestyle",
    "superCategory": "Household Essentials",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMjk=",
    "groupings": [
      {
        "id": 274585,
        "name": "Home Decor"
      },
      {
        "id": 11740,
        "name": "Plants & Bouquets"
      },
      {
        "id": 11705,
        "name": "Bedsheets & Towels"
      },
      {
        "id": 416530,
        "name": "Gardening"
      },
      {
        "id": 11710,
        "name": "Decorative Lights"
      },
      {
        "id": 11702,
        "name": "Home Needs"
      },
      {
        "id": 628253,
        "name": "Tissues & Disposables"
      },
      {
        "id": 131574,
        "name": "Jewellery"
      },
      {
        "id": 11703,
        "name": "Innerwear"
      },
      {
        "id": 11707,
        "name": "Lifestyle Accessories"
      },
      {
        "id": 659636,
        "name": "Party & Festive Needs"
      },
      {
        "id": 627704,
        "name": "Socks & Handkerchiefs"
      },
      {
        "id": 11709,
        "name": "Fresheners"
      },
      {
        "id": 21983,
        "name": "Pooja Needs"
      },
      {
        "id": 22864,
        "name": "Bathroom Essentials"
      },
      {
        "id": 22865,
        "name": "Bags"
      },
      {
        "id": 127889,
        "name": "E-Gift Cards"
      }
    ]
  },
  {
    "name": "Stationery & Games",
    "superCategory": "Household Essentials",
    "uuid": "OTg3NjU0MzIxMjM0NTMzMjU=",
    "groupings": [
      {
        "id": 627397,
        "name": "Notebooks & Diaries"
      },
      {
        "id": 627401,
        "name": "Pens & Pencils"
      },
      {
        "id": 12256,
        "name": "Toys & Games"
      },
      {
        "id": 11730,
        "name": "Glue & Tape"
      },
      {
        "id": 12254,
        "name": "Books & Magazines"
      },
      {
        "id": 12255,
        "name": "Bags & School Needs"
      },
      {
        "id": 714981,
        "name": "Children's Books"
      },
      {
        "id": 583269,
        "name": "Arts & Crafts"
      },
      {
        "id": 12257,
        "name": "Files & Office Needs"
      },
      {
        "id": 627415,
        "name": "Gift Wraps & Bags"
      },
      {
        "id": 11731,
        "name": "Sports & Gym"
      },
      {
        "id": 11729,
        "name": "Shoe Polish & Brush"
      }
    ]
  },
  {
    "name": "Chips & Namkeen",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNjg=",
    "groupings": [
      {
        "id": 11402,
        "name": "Chips & Wafers"
      },
      {
        "id": 11405,
        "name": "Bhujia & Mixtures"
      },
      {
        "id": 11404,
        "name": "Namkeen Snacks"
      },
      {
        "id": 11407,
        "name": "Nachos"
      },
      {
        "id": 11403,
        "name": "Healthy Snacks"
      },
      {
        "id": 11406,
        "name": "Popcorn"
      },
      {
        "id": 11408,
        "name": "Papad & Fryums"
      },
      {
        "id": 11410,
        "name": "Premium"
      },
      {
        "id": 11409,
        "name": "Gift Packs"
      }
    ]
  },
  {
    "name": "Drinks & Juices",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTE=",
    "groupings": [
      {
        "id": 11607,
        "name": "Soft Drinks"
      },
      {
        "id": 673755,
        "name": "Fruit Juices"
      },
      {
        "id": 885907,
        "name": "Zero Sugar Drinks"
      },
      {
        "id": 14471,
        "name": "Energy Drinks"
      },
      {
        "id": 304488,
        "name": "Hydration Drinks"
      },
      {
        "id": 11613,
        "name": "Soda & Mixers"
      },
      {
        "id": 11615,
        "name": "Water & Ice Cubes"
      },
      {
        "id": 18673,
        "name": "Mango Drinks"
      },
      {
        "id": 17133,
        "name": "Soy Milk & More"
      },
      {
        "id": 18675,
        "name": "Cold Coffee & Ice Tea"
      },
      {
        "id": 11616,
        "name": "Coconut Water"
      },
      {
        "id": 11609,
        "name": "Concentrates & Syrups"
      },
      {
        "id": 11750,
        "name": "Premium"
      },
      {
        "id": 18695,
        "name": "Beverages Gift Packs"
      }
    ]
  },
  {
    "name": "Ice Creams & More",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMxOTg=",
    "groupings": [
      {
        "id": 12770,
        "name": "Tubs"
      },
      {
        "id": 12768,
        "name": "Sticks"
      },
      {
        "id": 15719,
        "name": "Cones"
      },
      {
        "id": 12769,
        "name": "Cassata & Sandwich"
      },
      {
        "id": 12778,
        "name": "Single Serve Cups"
      },
      {
        "id": 806290,
        "name": "Cakes & Others"
      },
      {
        "id": 12779,
        "name": "Guilt-Free"
      },
      {
        "id": 12777,
        "name": "Gourmet"
      },
      {
        "id": 354853,
        "name": "Syrups"
      }
    ]
  },
  {
    "name": "Instant Food",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDk=",
    "groupings": [
      {
        "id": 11624,
        "name": "Noodles"
      },
      {
        "id": 11629,
        "name": "Frozen Veg Snacks"
      },
      {
        "id": 11626,
        "name": "Pasta"
      },
      {
        "id": 11625,
        "name": "Frozen Non-Veg Snacks"
      },
      {
        "id": 11628,
        "name": "Soup"
      },
      {
        "id": 11627,
        "name": "Ready to Eat"
      },
      {
        "id": 11630,
        "name": "Idli & Dosa Batter"
      },
      {
        "id": 11631,
        "name": "Dessert & Cake Mixes"
      },
      {
        "id": 11632,
        "name": "Organic & Premium"
      },
      {
        "id": 18693,
        "name": "Energy Bars"
      }
    ]
  },
  {
    "name": "Paan Corner",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDc=",
    "groupings": [
      {
        "id": 15119,
        "name": "Cigarettes"
      },
      {
        "id": 383144,
        "name": "Lighters"
      },
      {
        "id": 62439,
        "name": "Cigar"
      },
      {
        "id": 11644,
        "name": "Rolling Needs"
      },
      {
        "id": 744872,
        "name": "Hookah Needs"
      },
      {
        "id": 127956,
        "name": "Rolling Tobacco"
      },
      {
        "id": 127957,
        "name": "Paan Masala"
      },
      {
        "id": 438175,
        "name": "Ashtrays"
      },
      {
        "id": 11649,
        "name": "Mouth Fresheners & Gums"
      },
      {
        "id": 389984,
        "name": "Non-Tobacco Blends"
      },
      {
        "id": 15725,
        "name": "Smoking Cessation"
      }
    ]
  },
  {
    "name": "Sauces & Spreads",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNDg=",
    "groupings": [
      {
        "id": 11643,
        "name": "Tomato Ketchup"
      },
      {
        "id": 11636,
        "name": "Jam & Spreads"
      },
      {
        "id": 11641,
        "name": "Mayonnaise"
      },
      {
        "id": 11638,
        "name": "Chutney & Pickle "
      },
      {
        "id": 11639,
        "name": "Peanut Butter"
      },
      {
        "id": 11634,
        "name": "Asian Sauces"
      },
      {
        "id": 11640,
        "name": "Chyawanprash & Honey"
      },
      {
        "id": 105531,
        "name": "Syrups"
      },
      {
        "id": 326530,
        "name": "Dips & Salad Dressings"
      },
      {
        "id": 11633,
        "name": "Cooking Sauces"
      },
      {
        "id": 11635,
        "name": "Premium"
      }
    ]
  },
  {
    "name": "Sweets & Chocolates",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNjc=",
    "groupings": [
      {
        "id": 11414,
        "name": "Chocolates"
      },
      {
        "id": 11415,
        "name": "Chocolate Packs"
      },
      {
        "id": 18681,
        "name": "Chocolate Gift Pack"
      },
      {
        "id": 11418,
        "name": "Indian Sweets"
      },
      {
        "id": 11417,
        "name": "Candies & Gum"
      },
      {
        "id": 13640,
        "name": "Premium"
      },
      {
        "id": 18685,
        "name": "Energy Bars"
      },
      {
        "id": 11419,
        "name": "Syrups"
      }
    ]
  },
  {
    "name": "Tea, Coffee & Milk Drinks",
    "superCategory": "Snacks & Drinks",
    "uuid": "OTg3NjU0MzIxMjM0NTMzNTA=",
    "groupings": [
      {
        "id": 11617,
        "name": "Tea"
      },
      {
        "id": 11618,
        "name": "Coffee"
      },
      {
        "id": 18677,
        "name": "Hot Chocolate"
      },
      {
        "id": 11619,
        "name": "Green Tea"
      },
      {
        "id": 11622,
        "name": "Milk Drinks"
      },
      {
        "id": 11620,
        "name": "Cold Coffee & Ice Tea"
      },
      {
        "id": 11621,
        "name": "Bags & Premixes"
      },
      {
        "id": 11623,
        "name": "Premium"
      },
      {
        "id": 899305,
        "name": "Herbal Infusion"
      }
    ]
  }
];

  // ---------- Helpers ----------
  const LIMIT = 15;
  const MIN_DISCOUNT_CUTOFF = 59; // Stop fetching next pages once discount drops below 59%
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tx = (v) => (v && typeof v === "object" ? v.text || "" : v == null ? "" : String(v));
  const toNum = (s) => { const n = parseFloat(String(s).replace(/[^0-9.]/g, "")); return Number.isFinite(n) ? n : 0; };
  const round2 = (n) => Math.round(n * 100) / 100;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cap = (s) => String(s || "").split(" ").map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : "")).join(" ");

  // Session caches to prevent duplicate calls, scoped by store location
  const fullSearchCache = new Map();
  const megaScoutCache = new Map();
  const catDealsCache = new Map();

  function getCacheKey(prefix, key) {
    return `${CTX.lat || ""},${CTX.lon || ""}:${prefix}:${String(key).toLowerCase()}`;
  }

  // ---------- Parsing ----------
  function toItem(d) {
    const ci = (d.atc_action && d.atc_action.add_to_cart && d.atc_action.add_to_cart.cart_item) || null;
    const name = tx(d.name) || (ci && (ci.display_name || ci.product_name)) || "";
    const price = toNum(tx(d.normal_price)) || Number(ci && ci.price) || 0;
    let mrp = toNum(tx(d.mrp)) || Number(ci && ci.mrp) || 0;
    if (!name || !price) return null;
    if (!mrp || mrp < price) mrp = price;

    const ratingNum = parseFloat(d.rating && d.rating.value);
    let badge = "";
    if (Array.isArray(d.product_badges) && d.product_badges.length) badge = tx(d.product_badges[0]);
    else if (d.product_badge_type) badge = String(d.product_badge_type);
    const img = (d.image && (d.image.url || d.image)) || (ci && ci.image_url) || "";
    const cat = tx(d.category_name) || tx(d.category) || tx(d.l1_category) || tx(d.sub_category) || (ci && (tx(ci.category_name) || tx(ci.l1_category) || tx(ci.category))) || "";

    return {
      productId: String(d.product_id != null ? d.product_id : (ci && ci.product_id) || ""),
      name,
      category: cat,
      categories: cat ? [cat] : [],
      brand: tx(d.brand_name) || d.brand || (ci && ci.brand) || "",
      variant: tx(d.variant) || (ci && ci.unit) || "",
      mrp,
      price,
      discountPct: round2(((mrp - price) / mrp) * 100),
      savings: round2(mrp - price),
      soldOut: d.is_sold_out === true || (ci && ci.inventory === 0) || d.inventory === 0,
      rating: Number.isFinite(ratingNum) ? ratingNum : null,
      ratingCount: d.rating && d.rating.count != null ? tx(d.rating.count) : "",
      badge,
      image: typeof img === "string" && img.startsWith("https://") ? img : "",
    };
  }

  // Walks the response structure safely
  function parseItems(json) {
    const out = [];
    (function walk(node, depth) {
      if (!node || typeof node !== "object" || depth > 14) return;
      if (Array.isArray(node)) { node.forEach((n) => walk(n, depth + 1)); return; }
      const d = node.data;
      if (d && typeof d === "object" && !Array.isArray(d)) {
        const item = toItem(d);
        if (item) { out.push(item); return; }
      }
      for (const k in node) walk(node[k], depth + 1);
    })(json && json.response ? json.response : json, 0);
    return out;
  }

  function shouldStopAtCutoff(pageItems) {
    if (!pageItems || pageItems.length === 0) return true;
    if (pageItems.every((it) => it.soldOut)) return true;
    const lastRow = pageItems.slice(-3);
    const hasAboveCutoff = lastRow.some((it) => Math.round(it.discountPct) >= MIN_DISCOUNT_CUTOFF);
    return !hasAboveCutoff;
  }

  // ---------- Keyword Search Crawler ----------
  async function crawlSearch(keyword, onProgress, signal) {
    const seen = new Set();
    const items = [];
    let pageIdx = 0, complete = false, partial = false;
    const MAX_SEARCH_PAGES = 3; // strictly max 3 pages

    while (!complete && pageIdx < MAX_SEARCH_PAGES) {
      if (signal && signal.aborted) {
        if (items.length > 0) {
          return { items, complete: false, partial, cancelled: true, pagesScanned: pageIdx };
        }
        throw new DOMException("Aborted", "AbortError");
      }

      const searchUrl = `https://blinkit.com/v1/layout/search?q=${encodeURIComponent(keyword)}&search_type=type_to_search&page_index=${pageIdx}&offset=${pageIdx * 15}&limit=15&oos_visibility=true&sort=discount_desc`;

      let json = null;
      try {
        const res = await fetch(searchUrl, {
          method: "POST",
          signal,
          headers: {
            "content-type": "application/json",
            accept: "*/*",
            app_client: "consumer_web",
            lat: CTX.lat,
            lon: CTX.lon,
          },
          body: JSON.stringify({
            query: keyword,
            q: keyword,
            search_query: keyword,
            page_index: pageIdx,
            offset: pageIdx * 15,
            limit: 15,
            oos_visibility: "true",
            sort: "discount_desc",
          }),
        });
        if (!res.ok) throw new Error("HTTP " + res.status);
        json = await res.json();
      } catch (err) {
        if (err.name === "AbortError" || (signal && signal.aborted)) {
          if (items.length > 0) {
            return { items, complete: false, partial, cancelled: true, pagesScanned: pageIdx };
          }
          throw err;
        }
        partial = true;
        break;
      }

      const list = parseItems(json);
      const beforeCount = items.length;

      if (list && list.length > 0) {
        list.forEach((it) => {
          const key = it.productId || (it.name + "|" + it.variant);
          if (!seen.has(key)) {
            seen.add(key);
            items.push(it);
          }
        });
      }

      pageIdx++;
      onProgress(items.length, pageIdx);

      // Page 1 & Page 2 are fetched whenever new items exist; Page 3 is fetched only if discount >= MIN_DISCOUNT_CUTOFF.
      if (!list || list.length === 0 || items.length === beforeCount || (pageIdx >= 2 && shouldStopAtCutoff(list))) {
        complete = true;
      }

      if (!complete && pageIdx < MAX_SEARCH_PAGES) {
        await sleep(500); // 500ms courtesy pause between page calls
        if (signal && signal.aborted) {
          if (items.length > 0) {
            return { items, complete: false, partial, cancelled: true, pagesScanned: pageIdx };
          }
          throw new DOMException("Aborted", "AbortError");
        }
      }
    }

    return { items, complete, partial, cancelled: false, pagesScanned: pageIdx };
  }

  // ---------- 25 Main Categories Keywords for Mega Deals Scout ----------
  const ALL_KEYWORDS = [
    "atta", "rice", "dal", "ghee", "oil",
    "masala", "dry fruits", "dairy", "sweets", "chocolate",
    "snacks", "biscuits", "munchies", "instant", "tea",
    "coffee", "beverages", "ice cream", "bath", "skincare",
    "haircare", "oral", "detergents", "cleaning", "kitchen"
  ];

  const QUICK_KEYWORDS = [
    "Atta", "Rice", "Dal", "Ghee", "Sweets",
    "Chocolate", "Cake", "Snacks", "Dry Fruits", "Coffee",
    "Ice Cream", "Dairy", "Oil", "Skincare", "Beverages"
  ];

  async function fetchKeywordPage0(keyword, signal) {
    const fullKey = getCacheKey("search", keyword);
    if (fullSearchCache.has(fullKey)) {
      return fullSearchCache.get(fullKey).items;
    }
    const megaKey = getCacheKey("mega", keyword);
    if (megaScoutCache.has(megaKey)) {
      return megaScoutCache.get(megaKey).items;
    }
    const searchUrl = `https://blinkit.com/v1/layout/search?q=${encodeURIComponent(keyword)}&search_type=type_to_search&page_index=0&offset=0&limit=15&oos_visibility=true&sort=discount_desc`;
    const res = await fetch(searchUrl, {
      method: "POST",
      signal,
      headers: {
        "content-type": "application/json",
        accept: "*/*",
        app_client: "consumer_web",
        lat: CTX.lat,
        lon: CTX.lon,
      },
      body: JSON.stringify({
        query: keyword,
        q: keyword,
        search_query: keyword,
        page_index: 0,
        offset: 0,
        limit: 15,
        oos_visibility: "true",
        sort: "discount_desc",
      }),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    return parseItems(json);
  }

  // ---------- Results page (runs inside the new tab) ----------
  const RESULTS_CSS = `
:root{--bg:#fff;--fg:#171a17;--muted:#667064;--line:#e4e7e1;--soft:#f4f6f2;--accent:#0c831f;--accent-ink:#fff;--tint:#e6f4e8}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,input,select{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.wrap{max-width:1280px;margin:0 auto;padding:20px 20px 48px}
h1{margin:0;font-size:18px;font-weight:650}
.meta{margin-top:2px;color:var(--muted);display:flex;flex-wrap:wrap;gap:4px 14px}
.note{margin-top:10px;padding:8px 12px;border-radius:6px;background:var(--soft);color:var(--muted);font-size:12.5px;line-height:1.4}
.note.warn{background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-weight:600}
.note.success{background:#f0fdf4;border:1px solid #bbf7d0;color:#166534;font-weight:600}
.bar{position:sticky;top:0;z-index:2;background:var(--bg);display:flex;justify-content:space-between;align-items:center;padding:12px 0;margin-top:8px;border-bottom:1px solid var(--line);gap:12px}
.bar-row{display:flex;align-items:center;gap:8px}
.r1{flex:1;max-width:560px}
.r1 .search{flex:1;max-width:280px;height:30px;padding:0 10px;border:1px solid var(--line);border-radius:6px;background:var(--bg)}
.r2{flex:none}
.chip,.seg button{height:30px;padding:0 10px;border:1px solid var(--line);border-radius:6px;background:var(--bg);cursor:pointer;white-space:nowrap}
.chip[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.sel{height:30px;padding:0 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg)}
.seg{display:flex}.seg button{border-radius:0}.seg button:first-child{border-radius:6px 0 0 6px}.seg button:last-child{border-radius:0 6px 6px 0;border-left:0}
.seg button[aria-pressed=true]{background:var(--soft);font-weight:600}
.count{color:var(--muted);padding:8px 0}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th{position:sticky;top:55px;background:var(--bg);text-align:right;font-weight:500;color:var(--muted);padding:6px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
th.col-prod,td.col-prod{text-align:left}
th.col-off,td.col-off{text-align:center}
th button{border:0;background:none;color:inherit;cursor:pointer;padding:0}
th[aria-sort] button{color:var(--fg);font-weight:600}
td{padding:7px 10px;border-bottom:1px solid var(--line);text-align:right;vertical-align:middle;white-space:nowrap}
tr:hover td{background:var(--soft)}
.prod{text-decoration:none;color:inherit;display:flex;align-items:center;gap:10px;white-space:normal;min-width:240px}
.prod:hover .pn{color:var(--accent);text-decoration:underline}
.prod img,.ph{width:48px;height:48px;flex:none;object-fit:contain;border-radius:6px;background:var(--soft)}
.pinfo{min-width:0;flex:1}
.pn{font-weight:500}
.ps{display:flex;gap:8px;color:var(--muted);font-size:12px}
.oos{opacity:.5}
.tag{font-size:11px;padding:0 6px;border-radius:4px;background:var(--soft);color:var(--muted)}
.mrp{color:var(--muted);text-decoration:line-through}
.price{font-weight:650}
.off{display:inline-flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 6px;border-radius:4px;font-weight:700;line-height:1.05;text-align:center;box-sizing:border-box}
.off .pct{font-size:11.5px;font-weight:800;letter-spacing:-0.2px}
.off .lbl{font-size:8px;font-weight:700;text-transform:uppercase;letter-spacing:0.4px;opacity:.95}
.off.lo{color:var(--muted)}.off.mid{background:var(--tint);color:var(--accent)}.off.hi{background:var(--accent);color:var(--accent-ink)}
.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:14px;padding-top:8px}
.card{text-decoration:none;color:inherit;width:100%;border:1px solid var(--line);border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:6px;background:#fff;transition:box-shadow .12s,transform .12s;box-sizing:border-box;cursor:pointer}
.card:hover{box-shadow:0 4px 14px rgba(0,0,0,.08);transform:translateY(-1px)}
.thumb{position:relative;width:100%;aspect-ratio:1/1;display:flex;align-items:center;justify-content:center;background:#fff;border-radius:6px;overflow:hidden}
.thumb img{width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain;display:block}
.thumb .ph{width:100%;height:100%;background:var(--soft)}
.thumb .off{position:absolute;left:6px;top:6px;z-index:1;box-shadow:0 1px 3px rgba(0,0,0,.15);padding:3px 6px}
.cname{font-weight:500;font-size:13px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:35px}
.card:hover .cname{color:var(--accent)}
.cmeta{color:var(--muted);font-size:11px}
.cprice{display:flex;gap:6px;align-items:baseline;margin-top:auto;padding-top:2px}
.cprice b{font-size:14px;font-weight:650;color:#171a17}
.cprice s{color:var(--muted);font-size:12px}
.empty{padding:40px 0;text-align:center;color:var(--muted)}

@media (max-width:1024px) and (min-width:641px){
  .grid{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:10px}
}

@media (max-width:640px){
  .wrap{padding:12px 8px 40px}
  h1{font-size:16px}
  .meta{font-size:11px;gap:4px 8px}
  .bar{flex-direction:column;align-items:stretch;gap:6px;padding:8px 0}
  .bar-row{width:100%;display:flex;align-items:center;gap:6px;flex-wrap:nowrap}
  .r1{display:flex;max-width:none}
  .r1 .search{flex:1;min-width:0;height:32px;max-width:none}
  .r1 .chip{flex:none;height:32px;padding:0 8px;font-size:11.5px}
  .r2{display:flex;width:100%}
  .r2 .chip{flex:none;height:32px;padding:0 8px;font-size:11.5px}
  .r2 .sel{flex:1;min-width:0;height:32px;padding:0 4px;font-size:11.5px}
  .r2 .seg{flex:none;height:32px}
  .r2 .seg button{height:32px;padding:0 8px;font-size:11.5px}
  .btn-csv{display:none!important}
  .grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:6px}
  .card{padding:6px 4px;gap:4px;border-radius:6px}
  .thumb .off{left:4px;top:4px;padding:2px 4px}
  .off .pct{font-size:10px}
  .off .lbl{font-size:7px}
  .cname{font-size:11.5px;line-height:1.25;min-height:29px}
  .cmeta{font-size:10px}
  .cprice{gap:4px}
  .cprice b{font-size:12px}
  .cprice s{font-size:10.5px}
  table{width:100%!important;table-layout:fixed!important;border-collapse:collapse}
  th{top:82px}
  th,td{padding:6px 4px;overflow:hidden;box-sizing:border-box}
  .col-prod{width:60%!important;text-align:left}
  .col-price{width:22%!important;text-align:right}
  .col-off{width:18%!important;text-align:center}
  .prod{min-width:0!important;gap:6px}
  .prod img,.ph{width:36px;height:36px;flex:none}
  .pinfo{min-width:0;flex:1;overflow:hidden}
  .pn{font-size:11.5px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
  .ps{font-size:10px;gap:3px;flex-wrap:wrap;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .price{font-size:12px;font-weight:700}
  .hide-s{display:none!important}
}
`;

  function pageMain() {
    let D = JSON.parse(document.getElementById("data").textContent);
    const h = (tag, a, ...kids) => {
      const e = document.createElement(tag);
      for (const k in a || {}) {
        if (k === "class") e.className = a[k];
        else if (k === "text") e.textContent = a[k];
        else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), a[k]);
        else e.setAttribute(k, a[k]);
      }
      kids.flat().forEach((c) => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
      return e;
    };
    const inr = (n) => "\u20B9" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
    const st = { q: "", cat: "", minDisc: 0, inStock: false, key: "discountPct", dir: -1, view: "grid" };
    const SORTS = [
      ["discountPct:-1", "Highest discount"], ["savings:-1", "Biggest savings"], ["price:1", "Price, low to high"],
      ["price:-1", "Price, high to low"], ["rating:-1", "Top rated"], ["name:1", "Name, A to Z"],
    ];

    let catCounts = new Map();
    let uniqueCats = [];
    const catSel = h("select", {
      class: "sel sel-cat",
      "aria-label": "Filter by Category",
      onchange: () => {
        st.cat = catSel.value;
        render();
      }
    });

    function rebuildCats() {
      catCounts = new Map();
      D.items.forEach((it) => {
        const cats = (it.categories && it.categories.length) ? it.categories : (it.category ? [it.category] : []);
        cats.forEach((c) => {
          catCounts.set(c, (catCounts.get(c) || 0) + 1);
        });
      });
      uniqueCats = Array.from(catCounts.keys()).sort((a, b) => a.localeCompare(b));
      catSel.replaceChildren(
        h("option", { value: "", text: "All Categories (" + D.items.length + ")" }),
        ...uniqueCats.map((c) => h("option", { value: c, text: c + " (" + catCounts.get(c) + ")" }))
      );
      catSel.style.display = uniqueCats.length > 1 ? "" : "none";
      if (st.cat && !catCounts.has(st.cat)) st.cat = "";
      catSel.value = st.cat;
    }
    rebuildCats();

    function visible() {
      const q = st.q.trim().toLowerCase();
      const list = D.items.filter((it) => {
        const matchesQ = !q || (it.name + " " + it.brand + " " + it.variant + " " + (it.category || "")).toLowerCase().includes(q);
        const matchesDisc = it.discountPct >= st.minDisc;
        const matchesStock = !st.inStock || !it.soldOut;
        const matchesCat = !st.cat || it.category === st.cat || (it.categories && it.categories.includes(st.cat));
        return matchesQ && matchesDisc && matchesStock && matchesCat;
      });
      list.sort((a, b) => {
        let av = a[st.key], bv = b[st.key];
        if (av == null || bv == null) return av == null ? (bv == null ? 0 : 1) : -1;
        const c = typeof av === "string" ? av.localeCompare(bv) * st.dir : (av - bv) * st.dir;
        return c || b.discountPct - a.discountPct || b.savings - a.savings || a.name.localeCompare(b.name);
      });
      return list;
    }

    const getProductUrl = (it) => {
      if (!it) return "https://blinkit.com";
      const slug = (it.name || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
      return it.productId ? "https://blinkit.com/prn/" + slug + "/prid/" + it.productId : "https://blinkit.com/s/?q=" + encodeURIComponent(it.name);
    };

    const off = (it) => it.discountPct > 0
      ? h("span", { class: "off " + (it.discountPct >= 40 ? "hi" : it.discountPct >= 25 ? "mid" : "lo") },
          h("span", { class: "pct", text: Math.round(it.discountPct) + "%" }),
          h("span", { class: "lbl", text: "Off" }))
      : h("span", { class: "off lo", text: "\u2013" });
    const pic = (it) => it.image ? h("img", { src: it.image, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }) : h("div", { class: "ph" });

    const COLS = [
      ["name", "Product", 1, "col-prod"],
      ["mrp", "MRP", 1, "col-mrp hide-s"],
      ["price", "Price", 1, "col-price"],
      ["discountPct", "Off", -1, "col-off"],
      ["savings", "Save", -1, "col-save hide-s"],
      ["rating", "Rating", -1, "col-rating hide-s"]
    ];

    function listView(rows) {
      const head = h("tr", {}, COLS.map(([key, label, dir, cls]) => {
        const th = h("th", { class: cls },
          h("button", { text: label + (st.key === key ? (st.dir < 0 ? " \u2193" : " \u2191") : ""), onclick: () => {
            if (st.key === key) st.dir *= -1; else { st.key = key; st.dir = dir; }
            render();
          } }));
        if (st.key === key) th.setAttribute("aria-sort", st.dir < 0 ? "descending" : "ascending");
        return th;
      }));
      const body = rows.map((it) => h("tr", { class: it.soldOut ? "oos" : "" },
        h("td", { class: "col-prod" }, h("a", { class: "prod", href: getProductUrl(it), target: "_blank", rel: "noopener noreferrer" },
          pic(it),
          h("div", { class: "pinfo" },
            h("div", { class: "pn", text: it.name }),
            h("div", { class: "ps" },
              h("span", { text: it.variant }),
              h("span", { text: it.brand }),
              it.category ? h("span", { class: "tag", text: it.category }) : null,
              it.soldOut ? h("span", { class: "tag", text: "Sold out" }) : null)))),
        h("td", { class: "col-mrp hide-s" }, it.discountPct > 0 ? h("span", { class: "mrp", text: inr(it.mrp) }) : ""),
        h("td", { class: "col-price price", text: inr(it.price) }),
        h("td", { class: "col-off" }, off(it)),
        h("td", { class: "col-save hide-s", text: it.savings > 0 ? inr(it.savings) : "\u2013" }),
        h("td", { class: "col-rating hide-s", text: it.rating ? "\u2605 " + it.rating + (it.ratingCount ? " (" + it.ratingCount + ")" : "") : "\u2013" })));
      return h("table", {}, h("thead", {}, head), h("tbody", {}, body));
    }

    function gridView(rows) {
      return h("div", { class: "grid" }, rows.map((it) => h("a", { class: "card" + (it.soldOut ? " oos" : ""), href: getProductUrl(it), target: "_blank", rel: "noopener noreferrer" },
        h("div", { class: "thumb" }, pic(it), it.discountPct > 0 ? off(it) : null),
        h("div", { class: "cname", text: it.name }),
        h("div", { class: "cmeta", text: (it.soldOut ? "Sold out" : it.variant) + (it.category ? " \u00B7 " + it.category : "") }),
        h("div", { class: "cprice" }, h("b", { text: inr(it.price) }), it.discountPct > 0 ? h("s", { text: inr(it.mrp) }) : null))));
    }

    function exportCsv() {
      const q = (v) => {
        let s = String(v == null ? "" : v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const lines = [["Name", "Category", "Brand", "Variant", "MRP", "Price", "Discount %", "Savings", "In stock", "Rating", "URL"]]
        .concat(visible().map((i) => [i.name, i.category || "", i.brand, i.variant, i.mrp, i.price, i.discountPct, i.savings, i.soldOut ? "no" : "yes", i.rating, getProductUrl(i)]))
        .map((r) => r.map(q).join(","));
      const blobUrl = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
      const a = h("a", { href: blobUrl, download: "blinkit-deals.csv" });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    }

    const titleH1 = h("h1", { text: D.meta.category + " \u203A " + D.meta.subcategory });
    const metaWrap = h("div", { class: "meta" });
    const notesWrap = h("div", { class: "notes-wrap" });

    function renderHeaderMeta() {
      titleH1.textContent = D.meta.category + " \u203A " + D.meta.subcategory;
      const maxOff = D.items.reduce((m, i) => Math.max(m, i.discountPct), 0);
      const inStockN = D.items.filter((i) => !i.soldOut).length;
      const metaParts = [
        h("span", { text: D.items.length + " products" }),
        h("span", { text: "up to " + Math.round(maxOff) + "% off" }),
        h("span", { text: inStockN + " in stock" })
      ];
      if (D.meta.locality && D.meta.locality !== "Location not set") {
        metaParts.push(h("span", { text: "\uD83D\uDCCD " + D.meta.locality }));
      }
      metaWrap.replaceChildren(...metaParts);

      const notes = [];
      if (D.retryingCategories && D.retryingCategories.length) {
        notes.push(h("div", { class: "note warn", text: "⏳ Retrying " + D.retryingCategories.length + " categories (Attempt " + (D.retryAttempt || 1) + " of " + (D.maxRetries || 2) + "): " + D.retryingCategories.map(cap).join(", ") + "..." }));
      } else if (D.failedFinal && D.failedFinal.length) {
        notes.push(h("div", { class: "note warn", text: "⚠️ Could not load deals for: " + D.failedFinal.map(cap).join(", ") + " after 2 retries (rate-limited by Blinkit)." }));
      } else if (D.retrySuccess) {
        notes.push(h("div", { class: "note success", text: "✓ All categories loaded successfully!" }));
      } else if (D.partial) {
        notes.push(h("div", { class: "note", text: "Some pages failed to load, so this list may be incomplete." }));
      }
      if (D.cancelled) notes.push(h("div", { class: "note", text: "Search stopped early by user. Showing " + D.items.length + " products collected so far." }));
      else if (!D.complete && (!D.retryingCategories || !D.retryingCategories.length)) notes.push(h("div", { class: "note", text: "Stopped at the safety limit of " + D.items.length + " products, so the rest of this subcategory isn't included." }));
      notesWrap.replaceChildren(...notes);
    }
    renderHeaderMeta();

    const count = h("div", { class: "count" });
    const content = h("div", {});
    const mkChip = (label, on) => { const b = h("button", { class: "chip", "aria-pressed": "false", text: label, onclick: () => { on(); render(); } }); return b; };
    const c25 = mkChip("25%+", () => { st.minDisc = st.minDisc === 25 ? 0 : 25; });
    const c40 = mkChip("40%+", () => { st.minDisc = st.minDisc === 40 ? 0 : 40; });
    const c60 = mkChip("60%+", () => { st.minDisc = st.minDisc === 60 ? 0 : 60; });
    const cStock = mkChip("In stock", () => { st.inStock = !st.inStock; });
    const sel = h("select", { class: "sel", "aria-label": "Sort", onchange: () => { const [k, d] = sel.value.split(":"); st.key = k; st.dir = +d; render(); } },
      h("option", { value: "", hidden: "", text: "Column sort" }), SORTS.map(([v, t]) => h("option", { value: v, text: t })));
    const vGrid = h("button", { text: "Grid", onclick: () => { st.view = "grid"; render(); } });
    const vList = h("button", { text: "List", onclick: () => { st.view = "list"; render(); } });
    const search = h("input", { class: "search", type: "search", placeholder: "Search products or brands", "aria-label": "Search products", oninput: () => { st.q = search.value; render(); } });

    document.getElementById("app").append(h("div", { class: "wrap" },
      titleH1,
      metaWrap,
      notesWrap,
      h("div", { class: "bar" },
        h("div", { class: "bar-row r1" }, search, c25, c40, c60),
        h("div", { class: "bar-row r2" }, cStock, catSel, sel, h("div", { class: "seg" }, vGrid, vList), h("button", { class: "chip btn-csv", text: "Export CSV", onclick: exportCsv }))),
      count, content,
      h("div", { style: "margin-top:40px;padding:16px 0;border-top:1px solid var(--line);text-align:center;color:var(--muted);font-size:12px;line-height:1.5" },
        "⚡ Blinkit Deal Hunter & Scout Suite · Copyright © 2026 ",
        h("b", { style: "color:var(--fg)" }, "Jairaj Munirathnam"),
        " · Released under the ",
        h("a", { href: "https://opensource.org/licenses/MIT", target: "_blank", rel: "noopener noreferrer", style: "color:var(--accent);text-decoration:underline" }, "MIT License"))));

    function render() {
      const rows = visible();
      c25.setAttribute("aria-pressed", st.minDisc === 25); c40.setAttribute("aria-pressed", st.minDisc === 40); c60.setAttribute("aria-pressed", st.minDisc === 60);
      cStock.setAttribute("aria-pressed", st.inStock);
      vGrid.setAttribute("aria-pressed", st.view === "grid"); vList.setAttribute("aria-pressed", st.view === "list");
      sel.value = SORTS.some(([v]) => v === st.key + ":" + st.dir) ? st.key + ":" + st.dir : "";
      if (catSel) catSel.value = st.cat || "";
      count.textContent = "Showing " + rows.length + " of " + D.items.length;
      content.replaceChildren(rows.length ? (st.view === "grid" ? gridView(rows) : listView(rows)) : h("div", { class: "empty", text: "No products match these filters." }));
    }
    render();

    window.addEventListener("message", (ev) => {
      if (ev.data && ev.data.type === "UPDATE_DEALS" && ev.data.data) {
        D = ev.data.data;
        rebuildCats();
        renderHeaderMeta();
        render();
      }
    });
  }

  function buildResultsHtml(data) {
    const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    const title = data.meta.subcategory + " deals";
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
      esc(title) + '</title><style>' + RESULTS_CSS + '</style></head><body><div id="app"></div><script id="data" type="application/json">' +
      json + '</script><script>(' + pageMain.toString() + ')()</script></body></html>';
  }

  // Opens results only AFTER fetching is done
  let lastResultsHtml = null;

  function showOverlay(html) {
    let frame = document.getElementById("dh-overlay");
    if (frame) frame.remove();
    frame = document.createElement("div");
    frame.id = "dh-overlay";
    frame.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#fff;display:flex;flex-direction:column";

    const topBar = document.createElement("div");
    topBar.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:#f8f9fa;border-bottom:1px solid #e4e7e1";

    const title = document.createElement("span");
    title.style.cssText = "font:600 13px system-ui;color:#171a17";
    title.textContent = "Deal Hunter Results";

    const right = document.createElement("div");
    right.style.cssText = "display:flex;gap:8px;align-items:center";

    const note = document.createElement("span");
    note.style.cssText = "font:12px system-ui;color:#667064";
    note.textContent = "Pop-up blocked by browser:";

    const openTabBtn = document.createElement("button");
    openTabBtn.textContent = "Open in New Tab \u2197";
    openTabBtn.style.cssText = "padding:5px 12px;background:#0c831f;color:#fff;border:0;border-radius:6px;font:600 12px system-ui;cursor:pointer";
    openTabBtn.onclick = () => {
      const w = window.open("", "_blank");
      if (w) { w.document.open(); w.document.write(html); w.document.close(); }
    };

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "Close \u2715";
    closeBtn.style.cssText = "padding:5px 12px;background:#fff;color:#667064;border:1px solid #e4e7e1;border-radius:6px;font:500 12px system-ui;cursor:pointer";
    closeBtn.onclick = () => frame.remove();

    right.append(note, openTabBtn, closeBtn);
    topBar.append(title, right);

    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox");
    f.style.cssText = "flex:1;border:0;width:100%";
    f.srcdoc = html;

    frame.append(topBar, f);
    document.body.append(frame);
  }

  let activeResultsWin = null;

  function displayResults(html) {
    lastResultsHtml = html;
    $("view-last").hidden = false;
    let opened = false;
    try {
      if (activeResultsWin && !activeResultsWin.closed) {
        activeResultsWin.document.open();
        activeResultsWin.document.write(html);
        activeResultsWin.document.close();
        opened = true;
        return "tab";
      }
      const w = window.open("", "_blank");
      if (w) {
        w.document.open();
        w.document.write(html);
        w.document.close();
        activeResultsWin = w;
        opened = true;
      }
    } catch (e) {
      opened = false;
    }
    if (!opened) {
      showOverlay(html);
      return "overlay";
    }
    return "tab";
  }

  function updateResults(data) {
    const html = buildResultsHtml(data);
    lastResultsHtml = html;
    let delivered = false;
    try {
      if (activeResultsWin && !activeResultsWin.closed) {
        activeResultsWin.postMessage({ type: "UPDATE_DEALS", data }, "*");
        delivered = true;
      }
    } catch (_) {}
    const overlay = document.getElementById("dh-overlay");
    if (overlay) {
      const f = overlay.querySelector("iframe");
      if (f && f.contentWindow) {
        f.contentWindow.postMessage({ type: "UPDATE_DEALS", data }, "*");
        delivered = true;
      }
    }
    if (!delivered) {
      displayResults(html);
    }
  }

  // ---------- Sidebar (Claude's Pure Light Theme UI) ----------
  const CSS = `
:host{all:initial;pointer-events:none}
*,*::before,*::after{box-sizing:border-box}
.root{--bg:#fff;--fg:#171a17;--muted:#667064;--line:#e4e7e1;--soft:#f4f6f2;--accent:#0c831f;--accent-ink:#fff;--warn-bg:#fff6e0;--warn-fg:#7a4b00;--bad:#b3261e;
font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--fg)}
[hidden]{display:none!important}
button,select,input{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.launcher{position:fixed;right:24px;bottom:88px;width:52px;height:52px;border:3px solid #ffffff;border-radius:50%;background:#10b981;color:#ffffff;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 18px rgba(16,185,129,.55),0 2px 6px rgba(0,0,0,.22);transition:transform .15s ease,box-shadow .15s ease;z-index:2147483646;pointer-events:auto;box-sizing:border-box}
.launcher:hover{transform:scale(1.08);box-shadow:0 6px 22px rgba(16,185,129,.7),0 3px 8px rgba(0,0,0,.28)}
.launcher:active{transform:scale(.95)}
.open .launcher{display:none}
@media (max-width:640px){
  .launcher{right:18px;bottom:96px;width:50px;height:50px;border-width:2.5px}
}
.drawer{position:fixed;top:0;right:0;height:100vh;width:320px;max-width:100vw;background:var(--bg);border-left:1px solid var(--line);box-shadow:-10px 0 30px rgba(0,0,0,.1);display:flex;flex-direction:column;transform:translateX(100%);visibility:hidden;transition:transform .18s ease,visibility 0s .18s;z-index:2147483647;pointer-events:auto}
.open .drawer{transform:none;visibility:visible;transition-delay:0s}
header{display:flex;justify-content:space-between;align-items:center;padding:10px 16px 8px}
.title{font-size:14.5px;font-weight:700;display:flex;align-items:center;gap:6px;line-height:1.2}
.store-tag{font-size:11px;font-weight:600;color:var(--muted);background:var(--soft);border:1px solid var(--line);padding:1.5px 7px;border-radius:10px;line-height:1.2;letter-spacing:0.01em}
.hdr-actions{display:flex;gap:4px;align-items:center}
.icon{width:28px;height:28px;border:0;border-radius:6px;background:none;color:var(--muted);display:grid;place-items:center;cursor:pointer;padding:0;transition:background .12s,color .12s}
.icon:hover{background:var(--soft);color:var(--fg)}
.warn{margin:0 16px 8px;padding:6px 10px;border-radius:6px;background:var(--warn-bg);color:var(--warn-fg);font-size:11.5px}
.body{flex:1;overflow-y:auto;padding:0 16px 8px;display:flex;flex-direction:column;gap:8px}
label{display:flex;flex-direction:column;gap:3px;color:var(--muted);font-size:11.5px;font-weight:500}
select,input{width:100%;height:28px;padding:0 8px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px}
select:disabled,input:disabled{opacity:.55}
.seg{display:grid;grid-template-columns:1fr 1fr;padding:2px;border-radius:8px;background:var(--soft)}
.seg button{height:26px;border:0;border-radius:6px;background:none;color:var(--muted);font-weight:500;cursor:pointer}
.seg button[aria-selected=true]{background:var(--bg);color:var(--fg);box-shadow:0 0 0 1px var(--line)}
.primary{height:30px;border:0;border-radius:6px;background:var(--accent);color:var(--accent-ink);font-weight:600;cursor:pointer}
.primary:disabled{opacity:.45;cursor:not-allowed}
.link{padding:0;border:0;background:none;color:var(--accent);font-size:12px;text-decoration:underline;cursor:pointer}
.hint{margin:0;color:var(--muted);font-size:11px;line-height:1.35}
.divider{border-top:1px solid var(--line);margin:2px 0}
.kw-quick{display:flex;flex-direction:column;gap:4px;margin-top:1px}
.kw-quick-label{font-size:11px;font-weight:600;color:var(--muted)}
.kw-chips{display:flex;flex-wrap:wrap;gap:5px;max-height:82px;overflow-y:auto;padding-right:2px}
.kw-chips::-webkit-scrollbar{width:4px}
.kw-chips::-webkit-scrollbar-track{background:transparent}
.kw-chips::-webkit-scrollbar-thumb{background:var(--line);border-radius:4px}
.kw-chips::-webkit-scrollbar-thumb:hover{background:var(--muted)}
.kw-chip{height:24px;padding:0 8px;font-size:11px;border:1px solid var(--line);border-radius:12px;background:var(--soft);color:var(--fg);cursor:pointer;white-space:nowrap;transition:all .12s;font-weight:500}
.kw-chip:hover{background:var(--tint);border-color:var(--accent);color:var(--accent)}
.kw-chip:disabled{opacity:.45;cursor:not-allowed}
.mega-btn{height:32px;border:1px solid #10b981;border-radius:6px;background:#ecfdf5;color:#065f46;font-weight:650;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;transition:all .15s}
.mega-btn:hover{background:#10b981;color:#fff;border-color:#10b981}
.mega-btn:disabled{opacity:.45;cursor:not-allowed}
.sub-hdr{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted);font-weight:600}
.sub-actions{display:flex;gap:8px}
.sub-actions button{background:none;border:0;color:var(--accent);font-size:11.5px;padding:0;cursor:pointer;text-decoration:underline;font-weight:500}
.sub-actions button:hover{color:var(--accent)}
.sub-actions button:disabled{opacity:.45;cursor:not-allowed;text-decoration:none}
.sub-list{max-height:185px;overflow-y:auto;border:1px solid var(--line);border-radius:6px;padding:5px;background:var(--soft);display:flex;flex-direction:column;gap:4px}
.sub-item{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px;padding:5px 8px;border-radius:5px;cursor:pointer;font-size:12px;color:var(--fg);user-select:none;background:var(--bg);border:1px solid var(--line);transition:background .1s,border-color .1s;line-height:1.2}
.sub-item:hover{background:var(--tint);border-color:var(--accent)}
.sub-item input[type=checkbox]{margin:0!important;padding:0!important;width:15px!important;height:15px!important;min-width:15px;max-width:15px;accent-color:var(--accent);cursor:pointer;flex-shrink:0}
.sub-item span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:400;color:var(--fg)}
.sub-placeholder{padding:16px 8px;text-align:center;color:var(--muted);font-size:12px}
footer{padding:8px 16px 10px;border-top:1px solid var(--line);min-height:44px}
.progress{height:3px;margin-bottom:8px;border-radius:2px;background:var(--soft);overflow:hidden}
.progress i{display:block;height:100%;width:0;background:var(--accent);transition:width .15s}
.status{display:flex;justify-content:space-between;gap:8px;align-items:center;color:var(--muted);font-size:12px}
.status.error{color:var(--bad)}
@media (prefers-reduced-motion:reduce){.drawer,.progress i,.launcher{transition:none}}
`;

  const HTML = `
<div class="root" id="root">
  <button class="launcher" id="launcher" aria-label="Open Deal hunter" title="Deal hunter">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="7" cy="7" r="2.5" fill="currentColor"/><circle cx="17" cy="17" r="2.5" fill="currentColor"/></svg>
  </button>
  <aside class="drawer" role="dialog" aria-label="Deal hunter">
    <header>
      <div class="title">Deal hunter <span class="store-tag" id="ctx" style="display:none"></span></div>
      <div class="hdr-actions">
        <button class="icon" id="minimize" aria-label="Minimize" title="Minimize (keep icon)">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <button class="icon" id="close" aria-label="Close" title="Close Deal hunter completely">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </header>
    <div class="warn" id="locwarn" hidden>⚠️ Delivery location not detected. Please select your delivery address on Blinkit so prices and stock match your store.</div>
    <div class="body">
      <div class="seg" role="tablist">
        <button role="tab" id="t-kw" aria-selected="true">Search by Keyword</button>
        <button role="tab" id="t-cat" aria-selected="false">Search by Category</button>
      </div>

      <!-- Keyword Search Tab Panel -->
      <section id="p-kw" style="display:flex;flex-direction:column;gap:8px">
        <label>Keyword<input id="kw-input" type="search" placeholder="e.g. sweets, snacks, amul, milk" autocomplete="off" /></label>
        <p class="hint">Sorts by discount on server &amp; fetches pages until discount drops below 59%.</p>
        <button class="primary" id="kw-go" style="width:100%">Find keyword deals</button>

        <div class="divider"></div>

        <div class="kw-quick">
          <div class="kw-quick-label">⚡ Popular Deals (1-Click):</div>
          <div class="kw-chips" id="kw-chips"></div>
        </div>

        <div class="divider"></div>

        <button class="mega-btn" id="kw-all" type="button" style="width:100%">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          Scan All Deals (25 Categories)
        </button>
        <p class="hint" style="margin-top:-4px">Fetches page 1 of 25 essential keywords sorted by discount and displays all deals.</p>
      </section>

      <!-- Category Deals Tab Panel -->
      <section id="p-cat" hidden style="display:flex;flex-direction:column;gap:10px">
        <label>Category<select id="cat"></select></label>
        <div id="sub-wrap" style="display:flex;flex-direction:column;gap:6px">
          <div class="sub-hdr">
            <span id="sub-count">Subcategories</span>
            <div class="sub-actions" id="sub-actions" hidden>
              <button type="button" id="sub-sel-all">Select all</button>
              <button type="button" id="sub-clr-all">Clear all</button>
            </div>
          </div>
          <div class="sub-list" id="sub-list">
            <div class="sub-placeholder" id="sub-empty">Choose a category first</div>
          </div>
        </div>
        <p class="hint">Fetches Page 1 sorted by discount of each selected subcategory.</p>
        <button class="primary" id="go" style="width:100%" disabled>Find category deals</button>
      </section>
    </div>
    <footer>
      <div class="progress" id="prog" hidden><i id="bar"></i></div>
      <div class="status" id="statusrow">
        <span id="status" role="status">Ready. Enter a keyword or pick a category.</span>
        <button class="link" id="cancel" hidden>Cancel</button>
        <button class="link" id="view-last" hidden>View results &nearr;</button>
      </div>
      <div style="margin-top:6px;font-size:10px;color:var(--muted);text-align:center;line-height:1.2;opacity:0.85">
        © 2026 Jairaj Munirathnam · MIT License
      </div>
    </footer>
  </aside>
</div>`;

  const host = document.createElement("div");
  host.id = ROOT_ID;
  host.style.cssText = "position:fixed;z-index:2147483647;top:0;right:0;pointer-events:none";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = "<style>" + CSS + "</style>" + HTML;
  document.body.appendChild(host);
  const $ = (id) => shadow.getElementById(id);

  const sel = { cat: null, groups: [], selectedGroups: new Set() };
  const groupCache = new Map();
  let busy = false, ctrl = null;

  let lastStoreKey = "";
  function updateContextUI() {
    CTX = getDynamicContext();
    const currentStoreKey = `${CTX.lat || ""},${CTX.lon || ""},${CTX.chainId || ""}`;
    if (lastStoreKey && lastStoreKey !== currentStoreKey) {
      fullSearchCache.clear();
      megaScoutCache.clear();
      catDealsCache.clear();
      groupCache.clear();
    }
    lastStoreKey = currentStoreKey;
    let storeId = (CTX.chainId || "").trim();
    if (!storeId && CTX.locality) {
      const m = CTX.locality.match(/store\s*(\d+)/i);
      if (m) storeId = m[1];
    }
    if (storeId) {
      $("ctx").textContent = "Store " + storeId;
      $("ctx").style.display = "inline-flex";
      $("ctx").title = "Blinkit Store ID: " + storeId;
    } else {
      $("ctx").textContent = "";
      $("ctx").style.display = "none";
    }
    if (!isBlinkitHost()) {
      $("locwarn").innerHTML = '⚠️ Please open <a href="https://blinkit.com" target="_blank" rel="noopener noreferrer" style="color:inherit;font-weight:700;text-decoration:underline">blinkit.com</a> and set your delivery address first, then click this bookmarklet.';
      $("locwarn").hidden = false;
    } else {
      $("locwarn").textContent = "⚠️ Delivery location not detected. Please select your delivery address on Blinkit so prices and stock match your store.";
      $("locwarn").hidden = CTX.detected;
    }
  }
  updateContextUI();

  const setOpen = (open) => {
    $("root").classList.toggle("open", open);
    if (open) {
      updateContextUI();
      $("kw-input").focus();
    }
  };
  host._toggle = () => setOpen(!$("root").classList.contains("open"));
  const onEsc = (e) => { if (e.key === "Escape") setOpen(false); };
  $("launcher").onclick = () => setOpen(true);
  $("minimize").onclick = () => setOpen(false);
  $("close").onclick = () => {
    document.removeEventListener("keydown", onEsc);
    host.remove();
  };
  document.addEventListener("keydown", onEsc);

  function setStatus(msg, isError) {
    $("status").textContent = msg;
    $("statusrow").classList.toggle("error", !!isError);
  }
  function setBusy(on) {
    busy = on;
    $("go").disabled = on || sel.selectedGroups.size === 0;
    $("kw-go").disabled = on;
    $("kw-input").disabled = on;
    $("cat").disabled = on;
    shadow.querySelectorAll("#sub-list input[type=checkbox]").forEach((cb) => (cb.disabled = on));
    $("sub-sel-all").disabled = on;
    $("sub-clr-all").disabled = on;
    $("t-kw").disabled = on;
    $("t-cat").disabled = on;
    if ($("kw-all")) $("kw-all").disabled = on;
    shadow.querySelectorAll(".kw-chip").forEach((b) => (b.disabled = on));
    $("cancel").hidden = !on;
    $("prog").hidden = !on;
    if (!on) $("bar").style.width = "0";
  }
  const setProgress = (f) => { $("bar").style.width = Math.round(Math.min(1, f) * 100) + "%"; };
  $("cancel").onclick = () => ctrl && ctrl.abort();

  $("view-last").onclick = () => {
    if (lastResultsHtml) {
      const w = window.open("", "_blank");
      if (w) { w.document.open(); w.document.write(lastResultsHtml); w.document.close(); }
      else { showOverlay(lastResultsHtml); }
    }
  };

  // Tabs: Search by Keyword / Search by Category
  function showTab(name) {
    const isKw = name === "kw";
    $("t-kw").setAttribute("aria-selected", isKw);
    $("t-cat").setAttribute("aria-selected", !isKw);
    $("p-kw").hidden = !isKw;
    $("p-cat").hidden = isKw;
    if (isKw) $("kw-input").focus();
    else if (!$("cat").value) $("cat").focus();
  }
  $("t-kw").onclick = () => showTab("kw");
  $("t-cat").onclick = () => showTab("cat");

  // Populate Categories Dropdown (Claude's original optgroups)
  (function fillCategories() {
    const c = $("cat");
    c.innerHTML = "";
    const first = document.createElement("option");
    first.value = ""; first.textContent = "Choose a category";
    c.appendChild(first);
    const groups = {};
    TAXONOMY.forEach((col, idx) => (groups[col.superCategory || "Other"] = groups[col.superCategory || "Other"] || []).push({ col, idx }));
    Object.keys(groups).forEach((sc) => {
      const og = document.createElement("optgroup");
      og.label = sc;
      groups[sc].forEach(({ col, idx }) => {
        const o = document.createElement("option");
        o.value = idx; o.textContent = col.name;
        og.appendChild(o);
      });
      c.appendChild(og);
    });
  })();

  function updateSubUI() {
    const selCount = sel.selectedGroups.size;
    const totalCount = sel.groups.length;
    $("sub-count").textContent = totalCount ? "Subcategories (" + selCount + "/" + totalCount + ")" : "Subcategories";
    $("go").disabled = busy || selCount === 0;
    $("go").textContent = selCount > 0 ? "Find category deals (" + selCount + ")" : "Select at least 1 subcategory";
    if (selCount > 0) {
      setStatus("Selected " + selCount + " subcategories. Ready to scan.");
    } else if (totalCount > 0) {
      setStatus("Please select at least 1 subcategory.", true);
    }
  }

  function fillSubs(groups) {
    sel.groups = groups || [];
    // Auto-select all subcategories by default
    sel.selectedGroups = new Set((groups || []).map((g) => String(g.id)));

    const list = $("sub-list");
    list.innerHTML = "";

    if (!groups || !groups.length) {
      list.innerHTML = '<div class="sub-placeholder">No subcategories found</div>';
      $("sub-actions").hidden = true;
      updateSubUI();
      return;
    }

    groups.forEach((g) => {
      const item = document.createElement("label");
      item.className = "sub-item";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = String(g.id);
      cb.checked = true;
      cb.onchange = () => {
        if (cb.checked) sel.selectedGroups.add(String(g.id));
        else sel.selectedGroups.delete(String(g.id));
        updateSubUI();
      };
      const span = document.createElement("span");
      span.textContent = g.name;
      span.title = g.name;
      item.append(cb, span);
      list.appendChild(item);
    });

    $("sub-actions").hidden = false;
    updateSubUI();
  }

  $("sub-sel-all").onclick = () => {
    if (busy || !sel.groups.length) return;
    sel.selectedGroups = new Set(sel.groups.map((g) => String(g.id)));
    shadow.querySelectorAll("#sub-list input[type=checkbox]").forEach((cb) => (cb.checked = true));
    updateSubUI();
  };

  $("sub-clr-all").onclick = () => {
    if (busy || !sel.groups.length) return;
    sel.selectedGroups.clear();
    shadow.querySelectorAll("#sub-list input[type=checkbox]").forEach((cb) => (cb.checked = false));
    updateSubUI();
  };

  async function loadSubs(cat) {
    if (groupCache.has(cat.uuid)) { fillSubs(groupCache.get(cat.uuid)); return; }
    const list = $("sub-list");
    list.innerHTML = '<div class="sub-placeholder">Loading subcategories\u2026</div>';
    $("sub-actions").hidden = true;
    let groups = [];
    try {
      const c = new AbortController();
      const t = setTimeout(() => c.abort(), 6000);
      const res = await fetch("https://blinkit.com/v1/layout/listing", {
        method: "POST",
        signal: c.signal,
        headers: { "content-type": "application/json", app_client: "consumer_web", lat: CTX.lat, lon: CTX.lon },
        body: JSON.stringify({ collection_uuid: cat.uuid }),
      });
      clearTimeout(t);
      if (res.ok) {
        const json = await res.json();
        ((json && json.response && json.response.snippets) || []).forEach((sn) => {
          const d = sn.data || {};
          const meta = (sn.tracking && sn.tracking.widget_meta) || {};
          const title = (d.selected_title && d.selected_title.text) || (d.unselected_title && d.unselected_title.text) || meta.widget_title || "";
          if (title && meta.widget_id && !groups.some((g) => g.id === meta.widget_id)) groups.push({ id: meta.widget_id, name: title });
        });
      }
    } catch (e) { /* use bundled list */ }
    if (!groups.length) groups = cat.groupings || [];
    groupCache.set(cat.uuid, groups);
    if (sel.cat === cat) fillSubs(groups);
  }

  $("cat").onchange = () => {
    const v = $("cat").value;
    sel.groups = [];
    sel.selectedGroups.clear();
    setBusy(false);
    if (v === "") {
      sel.cat = null;
      $("sub-list").innerHTML = '<div class="sub-placeholder">Choose a category first</div>';
      $("sub-actions").hidden = true;
      $("sub-count").textContent = "Subcategories";
      $("go").disabled = true;
      $("go").textContent = "Find category deals";
      setStatus("Pick a category to start.");
      return;
    }
    sel.cat = TAXONOMY[+v];
    setStatus("Loading subcategories\u2026");
    loadSubs(sel.cat);
  };

  async function fetchSubPage1(catUuid, sub, signal) {
    const cacheKey = getCacheKey("cat", `${catUuid}:${sub.id}`);
    if (catDealsCache.has(cacheKey)) {
      return catDealsCache.get(cacheKey);
    }
    const body = {
      offset: "0",
      limit: String(LIMIT),
      collection_filters: "[]",
      collection_group_id: String(sub.id),
      collection_properties: JSON.stringify([{ id: 4179, name: "NEXT_PRODUCT_RECOMMENDATION", value: "true" }]),
      collection_uuid: catUuid,
      exclude_combos: "false",
      last_snippet_type: "product_card_snippet_type_2",
      last_widget_type: "product_container",
      oos_visibility: "true",
      page_index: "0",
      products: "[]",
      total_entities_processed: "0",
      total_pagination_items: String(LIMIT),
      applied_filters: null,
      sort: "discount_desc",
    };
    const url = `https://blinkit.com/v1/layout/listing_widgets?collection_uuid=${encodeURIComponent(catUuid)}&collection_group_id=${encodeURIComponent(sub.id)}&sort=discount_desc`;
    const r = await fetch(url, {
      method: "POST",
      signal,
      headers: { "content-type": "application/json", app_client: "consumer_web", lat: CTX.lat, lon: CTX.lon },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const json = await r.json();
    const items = parseItems(json);
    catDealsCache.set(cacheKey, items);
    return items;
  }

  // Category deals fetch: fetches Page 1 of each selected subcategory
  $("go").onclick = async () => {
    if (busy || !sel.cat || sel.selectedGroups.size === 0) return;
    if (!isBlinkitHost()) {
      setStatus("Please open blinkit.com and set your delivery address first.", true);
      return;
    }
    updateContextUI();
    if (!CTX.detected) {
      setStatus("Please select your delivery address on Blinkit first.", true);
      return;
    }

    const targetSubs = sel.groups.filter((g) => sel.selectedGroups.has(String(g.id)));
    if (!targetSubs.length) {
      setStatus("Please select at least 1 subcategory.", true);
      return;
    }

    ctrl = new AbortController();
    setBusy(true);
    setStatus("Scanning " + targetSubs.length + " subcategories...");
    setProgress(0.02);

    const seen = new Map();
    const items = [];
    let failedCount = 0;
    let cancelled = false;

    for (let i = 0; i < targetSubs.length; i++) {
      if (ctrl.signal.aborted) {
        cancelled = true;
        break;
      }
      const sub = targetSubs[i];
      setProgress((i + 0.1) / targetSubs.length);
      setStatus("Scanning (" + (i + 1) + "/" + targetSubs.length + "): " + sub.name + "...");

      try {
        const subItems = await fetchSubPage1(sel.cat.uuid, sub, ctrl.signal);
        if (subItems && subItems.length) {
          subItems.forEach((it) => {
            const copy = Object.assign({}, it);
            const key = copy.productId || (copy.name + "|" + copy.variant);
            const subName = sub.name;
            const existing = seen.get(key);
            if (!existing) {
              copy.category = subName;
              copy.categories = [subName];
              seen.set(key, copy);
              items.push(copy);
            } else {
              if (!existing.categories) existing.categories = [existing.category || subName];
              if (!existing.categories.includes(subName)) existing.categories.push(subName);
            }
          });
        }
      } catch (err) {
        if (err.name === "AbortError" || ctrl.signal.aborted) {
          cancelled = true;
          break;
        }
        failedCount++;
      }

      if (i < targetSubs.length - 1 && !ctrl.signal.aborted) {
        await sleep(120);
      }
    }

    setProgress(1);

    if (!items.length) {
      setBusy(false);
      if (cancelled) {
        setStatus("Cancelled.");
        return;
      }
      setStatus("No products found in selected subcategories.", true);
      return;
    }

    items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);

    const html = buildResultsHtml({
      items,
      complete: !cancelled && failedCount === 0,
      partial: failedCount > 0,
      cancelled,
      meta: {
        category: sel.cat.name,
        subcategory: targetSubs.length + " subcategories (" + items.length + " products)",
        locality: CTX.locality,
        chainId: CTX.chainId,
        at: Date.now(),
      },
    });

    const mode = displayResults(html);
    setStatus((cancelled ? "Stopped early. Found " : "Done! Found ") + items.length + " products across " + targetSubs.length + " subcategories" + (mode === "tab" ? ". Opened in a new tab." : "."));
    setBusy(false);
  };

  // Keyword deals fetch: opens results ONLY AFTER fetch completes
  async function executeKeywordSearch(customKw) {
    if (customKw && typeof customKw === "string") {
      $("kw-input").value = customKw;
    }
    const q = ($("kw-input").value || "").trim();
    if (!q) {
      setStatus("Please enter a keyword to search.", true);
      $("kw-input").focus();
      return;
    }
    if (busy) return;
    if (!isBlinkitHost()) {
      setStatus("Please open blinkit.com and set your delivery address first.", true);
      return;
    }

    updateContextUI();
    if (!CTX.detected) {
      setStatus("Please select your delivery address on Blinkit first.", true);
      return;
    }

    // Check session cache first
    const cacheKey = getCacheKey("search", q);
    if (fullSearchCache.has(cacheKey)) {
      const cached = fullSearchCache.get(cacheKey);
      const html = buildResultsHtml({
        items: cached.items, complete: cached.complete, partial: cached.partial, cancelled: false,
        meta: { category: 'Search: "' + q + '"', subcategory: cached.items.length + " products (" + cached.pagesScanned + " pages)", locality: CTX.locality, chainId: CTX.chainId, at: Date.now() },
      });
      const mode = displayResults(html);
      setStatus("Loaded " + cached.items.length + " products from session cache" + (mode === "tab" ? ". Opened in a new tab." : "."));
      return;
    }

    ctrl = new AbortController();
    setBusy(true);
    setStatus("Searching '" + q + "' (page 1)...");
    setProgress(0.05);

    try {
      const r = await crawlSearch(q, (count, pages) => {
        setProgress(Math.min(0.95, pages / 3));
        setStatus("Found " + count + " products (" + pages + " pages, 500ms pause)...");
      }, ctrl.signal);

      if (!r.items.length) {
        if (r.cancelled) {
          setStatus("Search cancelled.");
          return;
        }
        throw new Error("No products returned for '" + q + "'. Try another keyword.");
      }

      r.items.forEach((it) => {
        if (!it.category) it.category = cap(q);
        if (!it.categories || !it.categories.length) it.categories = [it.category];
      });
      r.items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);

      // Save to cache ONLY IF NOT CANCELLED
      if (!r.cancelled) {
        fullSearchCache.set(cacheKey, { items: r.items, complete: r.complete, partial: r.partial, pagesScanned: r.pagesScanned });
      }

      const html = buildResultsHtml({
        items: r.items, complete: r.complete, partial: r.partial, cancelled: r.cancelled,
        meta: { category: 'Search: "' + q + '"', subcategory: r.items.length + " products (" + r.pagesScanned + " pages)", locality: CTX.locality, chainId: CTX.chainId, at: Date.now() },
      });
      const mode = displayResults(html);
      setStatus((r.cancelled ? "Stopped early. Found " : "Done! Found ") + r.items.length + " products across " + r.pagesScanned + " pages" + (mode === "tab" ? ". Opened in new tab." : "."));
    } catch (e) {
      setStatus(e.name === "AbortError" ? "Search cancelled." : e.message, e.name !== "AbortError");
    } finally { setBusy(false); }
  }

  // Multi-Category Mega Deal Scout: strictly page 1 of 25 essential categories with auto-retry
  async function scanAllKeywords() {
    if (busy) return;
    if (!isBlinkitHost()) {
      setStatus("Please open blinkit.com and set your delivery address first.", true);
      return;
    }
    updateContextUI();
    if (!CTX.detected) {
      setStatus("Please select your delivery address on Blinkit first.", true);
      return;
    }

    ctrl = new AbortController();
    setBusy(true);
    setProgress(0.01);
    setStatus("Scanning 25 essential categories (page 1 deals)...");

    const seen = new Map();
    const items = [];
    const failedKeywords = [];
    let cancelled = false;

    try {
      for (let i = 0; i < ALL_KEYWORDS.length; i++) {
        if (ctrl.signal && ctrl.signal.aborted) {
          cancelled = true;
          break;
        }
        const kw = ALL_KEYWORDS[i];
        const fullKey = getCacheKey("search", kw);
        const megaKey = getCacheKey("mega", kw);
        const fromFull = fullSearchCache.has(fullKey);
        const fromMega = megaScoutCache.has(megaKey);
        const fromCache = fromFull || fromMega;

        setStatus("Scanning '" + kw + "' (" + (i + 1) + "/" + ALL_KEYWORDS.length + (fromCache ? " [cached]" : "") + ") · " + items.length + " deals found...");
        setProgress((i + 1) / ALL_KEYWORDS.length);

        let list = null;
        if (fromFull) {
          list = fullSearchCache.get(fullKey).items;
        } else if (fromMega) {
          list = megaScoutCache.get(megaKey).items;
        } else {
          try {
            list = await fetchKeywordPage0(kw, ctrl.signal);
          } catch (err) {
            if (err.name === "AbortError" || (ctrl.signal && ctrl.signal.aborted)) {
              cancelled = true;
              break;
            }
            failedKeywords.push(kw);
          }
        }

        if (list && list.length) {
          if (!fromCache) {
            megaScoutCache.set(megaKey, { items: list, complete: false, partial: false, pagesScanned: 1 });
          }
          const catName = cap(kw);
          for (const rawIt of list) {
            const it = Object.assign({}, rawIt);
            if (it.discountPct > 0) {
              const key = it.productId || (it.name + "|" + it.variant);
              const existing = seen.get(key);
              if (!existing) {
                it.category = catName;
                it.categories = [catName];
                seen.set(key, it);
                items.push(it);
              } else {
                if (!existing.categories) existing.categories = [existing.category || catName];
                if (!existing.categories.includes(catName)) existing.categories.push(catName);
              }
            }
          }
        }

        if (cancelled) break;

        // 250ms spacing between uncached category calls to prevent 429
        if (!fromCache && i < ALL_KEYWORDS.length - 1) {
          await sleep(250);
          if (ctrl.signal && ctrl.signal.aborted) {
            cancelled = true;
            break;
          }
        }
      }

      if (ctrl.signal && ctrl.signal.aborted) cancelled = true;

      if (!items.length && (cancelled || failedKeywords.length === 0)) {
        if (cancelled) {
          setStatus("Scan cancelled.");
          return;
        }
        throw new Error("No discounted products found across keywords.");
      }

      items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);

      let hasShownResults = false;
      let mode = null;
      if (items.length > 0) {
        // Requirement: Display results BEFORE retrying!
        const initialData = {
          items: [...items],
          complete: failedKeywords.length === 0 && !cancelled,
          partial: failedKeywords.length > 0,
          cancelled: cancelled,
          retryingCategories: !cancelled && failedKeywords.length > 0 ? [...failedKeywords] : [],
          retryAttempt: 1,
          maxRetries: 2,
          meta: {
            category: "⚡ All Deals Scout",
            subcategory: items.length + " deals across " + (ALL_KEYWORDS.length - failedKeywords.length) + "/" + ALL_KEYWORDS.length + " categories" + (cancelled ? " (early stop)" : ""),
            locality: CTX.locality,
            chainId: CTX.chainId,
            at: Date.now(),
          },
        };

        const initialHtml = buildResultsHtml(initialData);
        mode = displayResults(initialHtml);
        hasShownResults = true;
      }

      if (cancelled) {
        setStatus("Stopped early! Showing " + items.length + " deals" + (mode === "tab" ? ". Opened in a new tab." : "."));
        return;
      }

      if (failedKeywords.length === 0) {
        setStatus("Done! Found " + items.length + " deals across all " + ALL_KEYWORDS.length + " categories" + (mode === "tab" ? ". Opened in a new tab." : "."));
        return;
      }

      // If any failed, pause and retry up to 2 times
      let toRetry = [...failedKeywords];
      setStatus((hasShownResults ? "Showing " + items.length + " deals. " : "Initial scan rate-limited. ") + "Pausing to retry " + toRetry.length + " categories (attempt 1/2)...");

      // Pause before retry 1 to allow rate limiter to reset
      await sleep(2000);

      for (let attempt = 1; attempt <= 2 && toRetry.length > 0; attempt++) {
        if (ctrl.signal && ctrl.signal.aborted) {
          cancelled = true;
          break;
        }

        const stillFailed = [];
        for (let k = 0; k < toRetry.length; k++) {
          if (ctrl.signal && ctrl.signal.aborted) {
            cancelled = true;
            break;
          }
          const kw = toRetry[k];
          setStatus("Retrying '" + kw + "' (" + (k + 1) + "/" + toRetry.length + ", attempt " + attempt + "/2)...");

          try {
            const list = await fetchKeywordPage0(kw, ctrl.signal);
            if (list && list.length) {
              const catName = cap(kw);
              const megaKey = getCacheKey("mega", kw);
              megaScoutCache.set(megaKey, { items: list, complete: false, partial: false, pagesScanned: 1 });
              for (const rawIt of list) {
                const it = Object.assign({}, rawIt);
                if (it.discountPct > 0) {
                  const key = it.productId || (it.name + "|" + it.variant);
                  const existing = seen.get(key);
                  if (!existing) {
                    it.category = catName;
                    it.categories = [catName];
                    seen.set(key, it);
                    items.push(it);
                  } else {
                    if (!existing.categories) existing.categories = [existing.category || catName];
                    if (!existing.categories.includes(catName)) existing.categories.push(catName);
                  }
                }
              }
            }
          } catch (err) {
            if (err.name === "AbortError" || (ctrl.signal && ctrl.signal.aborted)) {
              cancelled = true;
              break;
            }
            stillFailed.push(kw);
          }

          if (k < toRetry.length - 1 && !cancelled) {
            await sleep(350);
          }
        }

        if (cancelled) {
          if (items.length > 0) {
            items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);
            const cancelData = {
              items: [...items],
              complete: false,
              partial: true,
              cancelled: true,
              meta: {
                category: "⚡ All Deals Scout",
                subcategory: items.length + " deals across " + ALL_KEYWORDS.length + " categories (early stop)",
                locality: CTX.locality,
                chainId: CTX.chainId,
                at: Date.now(),
              },
            };
            if (hasShownResults) updateResults(cancelData);
            else displayResults(buildResultsHtml(cancelData));
            setStatus("Stopped early! Showing " + items.length + " deals.");
          } else {
            setStatus("Scan cancelled.");
          }
          return;
        }

        toRetry = stillFailed;
        items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);

        const isLastAttempt = attempt >= 2 || toRetry.length === 0;
        const updatedData = {
          items: [...items],
          complete: toRetry.length === 0,
          partial: toRetry.length > 0,
          cancelled: false,
          retryingCategories: !isLastAttempt ? [...toRetry] : [],
          retryAttempt: attempt + 1,
          maxRetries: 2,
          retrySuccess: toRetry.length === 0 && failedKeywords.length > 0,
          failedFinal: isLastAttempt && toRetry.length > 0 ? [...toRetry] : [],
          meta: {
            category: "⚡ All Deals Scout",
            subcategory: items.length + " deals across " + (ALL_KEYWORDS.length - toRetry.length) + "/" + ALL_KEYWORDS.length + " categories",
            locality: CTX.locality,
            chainId: CTX.chainId,
            at: Date.now(),
          },
        };

        if (items.length > 0 || hasShownResults) {
          updateResults(updatedData);
          hasShownResults = true;
        }

        if (toRetry.length > 0 && attempt < 2) {
          setStatus((hasShownResults ? "Showing " + items.length + " deals. " : "") + "Pausing before final retry (" + toRetry.length + " categories remaining)...");
          await sleep(3000);
        }
      }

      if (!items.length) {
        throw new Error("No discounted products found across keywords (rate-limited by Blinkit).");
      }

      if (toRetry.length === 0) {
        setStatus("Done! All " + ALL_KEYWORDS.length + " categories loaded successfully (" + items.length + " deals found)!");
      } else {
        setStatus("Finished with " + items.length + " deals. (" + toRetry.length + " categories could not load after 2 retries).", true);
      }
    } catch (e) {
      if (e.name === "AbortError" || (ctrl.signal && ctrl.signal.aborted)) {
        if (items.length > 0) {
          items.sort((a, b) => b.discountPct - a.discountPct || b.savings - a.savings);
          const html = buildResultsHtml({
            items,
            complete: false,
            partial: failedKeywords.length > 0,
            cancelled: true,
            meta: {
              category: "⚡ All Deals Scout",
              subcategory: items.length + " deals across " + ALL_KEYWORDS.length + " categories (early stop)",
              locality: CTX.locality,
              chainId: CTX.chainId,
              at: Date.now(),
            },
          });
          const mode = displayResults(html);
          setStatus("Stopped early! Showing " + items.length + " deals" + (mode === "tab" ? ". Opened in a new tab." : "."));
        } else {
          setStatus("Scan cancelled.");
        }
      } else {
        setStatus(e.message, true);
      }
    } finally {
      setBusy(false);
    }
  }

  // Populate Quick Keyword Chips
  const chipsContainer = $("kw-chips");
  if (chipsContainer) {
    chipsContainer.innerHTML = "";
    QUICK_KEYWORDS.forEach((kw) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kw-chip";
      btn.textContent = kw;
      btn.onclick = () => {
        if (busy) return;
        executeKeywordSearch(kw);
      };
      chipsContainer.appendChild(btn);
    });
  }

  if ($("kw-all")) $("kw-all").onclick = scanAllKeywords;
  $("kw-go").onclick = () => executeKeywordSearch();
  $("kw-input").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      executeKeywordSearch();
    }
  };

  setOpen(false);
})();
