// Fiches techniques. "new" = PC actuel (lu sur la machine), "old" = ancien PC (facture du 07/05/2022).
window.PCS = {
  new: {
    name: "PC (02)", label: "ACTUEL", build: "https://www.buildcores.com/builds/31am-SsD4?share=true", tag: "AM5 · ZEN 5 · RTX 50",
    source: "Facture Grosbill du 16/07/2025", bought: "en juillet 2025",
    score: { value: 25062, label: "3DMark Time Spy", date: "24/08/2025", nomad: 8670, gpu: "RTX 5080" },   // mesuré sur ce PC (Documents/3DMark)
    parts: [
      { id: "cpu", cat: "Processeur", name: "AMD Ryzen 7 9800X3D", paid: 559, specs: [["Cœurs / threads", "8 / 16 (SMT désactivé sur ta machine : 8 actifs)"], ["Fréquence", "4,7 GHz · boost 5,2 GHz"], ["Cache L3", "96 Mo (3D V-Cache)"], ["Socket", "AM5"], ["TDP", "120 W"]] },
      { id: "gpu", cat: "Carte graphique", name: "MSI GeForce RTX 5080 SUPRIM", paid: 1599.9, specs: [["VRAM", "16 Go GDDR7"], ["Bus mémoire", "256 bits"], ["Cœurs CUDA", "10 752"], ["Puissance max", "360 W"], ["Architecture", "Blackwell"]] },
      { id: "mobo", cat: "Carte mère", name: "MSI MPG B850 EDGE TI WIFI", paid: 317.99, specs: [["Référence", "MS-7E62"], ["Chipset", "AMD B850"], ["Format", "ATX"], ["Mémoire", "4 × DDR5"], ["BIOS", "1.A62"], ["Réseau", "Wi-Fi 7"]] },
      { id: "ram", cat: "Mémoire", name: "G.Skill Trident Z5 64 Go DDR5-6000 blanche", paid: 289.99, specs: [["Kit", "2 × 32 Go"], ["Référence", "F5-6000J3036G32G"], ["Vitesse active", "6000 MT/s"], ["Latence", "CL30-36-36"], ["Slots", "A2 + B2 (dual channel)"]] },
      { id: "cooler", cat: "Refroidissement", name: "Lian Li HydroShift LCD 360S Blanc", note: "1re génération, écran carré", paid: 174.99, specs: [["Type", "Watercooling AIO"], ["Radiateur", "360 mm"], ["Ventilateurs", "3 × 120 mm"], ["Écran", "LCD 2,88\" 480 × 480"]] },
      { id: "ssd", cat: "SSD 2 To (E:)", name: "Samsung 990 EVO Plus 2 To", paid: 129.99, specs: [["Interface", "NVMe M.2 2280"], ["PCIe", "4.0 ×4 / 5.0 ×2"], ["Lecture", "jusqu'à 7 250 Mo/s"]] },
      { id: "ssd2", cat: "SSD système (C:)", name: "Samsung 990 EVO 1 To", paid: 89.99, specs: [["Interface", "NVMe M.2 2280"], ["PCIe", "4.0 ×4 / 5.0 ×2"], ["Lecture", "jusqu'à 5 000 Mo/s"]] },
      { id: "fans", cat: "Ventilateurs", name: "10 × be quiet! Light Wings LX 120 mm blanc", note: "Facture : 9 ventilateurs (3 packs de 3)", paid: 149.97, specs: [["Quantité", "10"], ["Taille", "120 mm"], ["Éclairage", "ARGB"], ["Pales", "Inversées (Reverse)"]] },
      { id: "psu", cat: "Alimentation", name: "Seasonic Focus GX-1000 V4 White", paid: 189.99, specs: [["Puissance", "1000 W"], ["Certification", "80 Plus Gold"], ["Format", "ATX"]] },
      { id: "case", cat: "Boîtier", name: "ASUS TUF Gaming GT502 Plus Blanc", specs: [["Format", "Moyen tour ATX"], ["Conception", "Double chambre, panneaux vitrés"], ["Ventilateurs fournis", "4 × ARGB"], ["Façade", "USB 3.2 Gen 2 Type-C"]] }
    ],
    extras: [["Total facture (16/07/2025)", "4 352,11 € TTC"], ["Montage en magasin", "149,99 €"], ["Garantie Excellence 5 ans", "700,31 €"], ["Câbles ventilateurs", "10,90 €"], ["Remise", "−10,91 €"], ["Écran principal", "ASUS ROG PG32UCDM · 32\" 4K QD-OLED 240 Hz"], ["Écran secondaire", "AOC 24G2W1G4 · 24\""], ["Clavier", "Razer Huntsman Elite"], ["Webcam", "Logitech StreamCam"], ["Récepteur", "Logitech LIGHTSPEED"], ["SSD externe", "Samsung T7 2 To"], ["Système", "Windows 11 Famille"]]
  },
  old: {
    name: "PC (01)", label: "ANCIEN", build: "https://www.buildcores.com/builds/XnnX8EjQj?share=true", tag: "LGA1200 · DDR4 · RTX 30",
    source: "Facture RIS Informatique n° 20802 du 07/05/2022", bought: "en mai 2022",
    parts: [
      { id: "cpu", cat: "Processeur", name: "Intel Core i9-11900K", paid: 670, specs: [["Cœurs / threads", "8 / 16"], ["Fréquence", "3,5 GHz · boost 5,3 GHz"], ["Cache L3", "16 Mo"], ["Socket", "LGA 1200"], ["TDP", "125 W"]] },
      { id: "gpu", cat: "Carte graphique", name: "MSI RTX 3080 VENTUS 3X 10G OC", paid: 1699, specs: [["VRAM", "10 Go GDDR6X"], ["Bus mémoire", "320 bits"], ["Cœurs CUDA", "8 704"], ["Puissance", "320 W"], ["Architecture", "Ampere"]] },
      { id: "mobo", cat: "Carte mère", name: "MSI MAG Z590 TORPEDO", paid: 309.9, specs: [["Référence", "911-7D08-010"], ["Chipset", "Intel Z590"], ["Format", "ATX"], ["Mémoire", "4 × DDR4"]] },
      { id: "ram", cat: "Mémoire", name: "Crucial Ballistix 32 Go DDR4-3200", paid: 217.99, specs: [["Kit", "2 kits de 2 × 8 Go (4 barrettes)"], ["Référence", "BL2K8G32C16U4R"], ["Vitesse", "3200 MHz"], ["Latence", "CL16"]] },
      { id: "cooler", cat: "Refroidissement", name: "NZXT Kraken X73 360 mm", paid: 164.9, specs: [["Type", "Watercooling AIO"], ["Radiateur", "360 mm"], ["Ventilateurs", "3 × 120 mm RGB"]] },
      { id: "ssd", cat: "SSD", name: "Samsung 980 1 To", paid: 149.9, specs: [["Référence", "MZ-V8V1T0BW"], ["Interface", "NVMe M.2 2280 · PCIe 3.0 ×4"], ["Lecture", "jusqu'à 3 500 Mo/s"]] },
      { id: "hdd", cat: "Disque dur", name: "WD Red Plus 2 To", paid: 87.35, specs: [["Référence", "WD20EFZX"], ["Format", "3,5\" SATA"], ["Cache", "128 Mo"]] },
      { id: "psu", cat: "Alimentation", name: "MSI 850 W 80+ Gold modulaire", paid: 165.9, specs: [["Référence facture", "MSIALIA850GF"], ["Puissance", "850 W"], ["Certification", "80 Plus Gold"], ["Câblage", "Modulaire"]] },
      { id: "case", cat: "Boîtier", name: "MSI MAG VAMPIRIC 300R", paid: 129.9, specs: [["Format", "Moyen tour ATX"], ["Façade", "Panneau latéral en verre trempé"], ["Ventilateurs", "Offerts à l'achat"]] }
    ],
    extras: [["Montage et configuration", "120,00 € (main d'œuvre)"], ["Total facture", "3 714,84 € TTC"]]
  }
};
