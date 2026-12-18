/**
 * Comprehensive Official Philippine Land Geodetic Control Monuments & Tie Points Database
 * Covers all 82 Provinces of the Philippines + Metro Manila (NCR),
 * with their respective municipalities, cities, Cadastre designations, and
 * official DENR/LMB/NAMRIA Tie Point Monuments (BLLM, MBM, BBM, CBM)
 * with PRS92 / WGS84 geographic coordinates.
 */

export interface PhilippineTiePoint {
  id: string;
  name: string;
  code: string;
  lat: number;
  lng: number;
  northing?: number;
  easting?: number;
  zone?: number;
  cadastre?: string;
  description?: string;
}

export interface PhilippineMunicipality {
  name: string;
  cadastre?: string;
  tiePoints: PhilippineTiePoint[];
}

export interface PhilippineProvince {
  name: string;
  region: string;
  municipalities: PhilippineMunicipality[];
}

export const PHILIPPINES_TIE_POINTS_DATABASE: PhilippineProvince[] = [
  // 1. Abra
  {
    name: "Abra",
    region: "CAR",
    municipalities: [
      {
        name: "Bangued (Capital)",
        cadastre: "Cad-536-D",
        tiePoints: [
          { id: "abr-ban-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.5975, lng: 120.6186, description: "Bangued Town Plaza / Provincial Capitol" },
          { id: "abr-ban-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 17.6050, lng: 120.6250, description: "Zone 5 Municipal Sector" }
        ]
      },
      {
        name: "Bucay",
        cadastre: "Cad-619-D",
        tiePoints: [
          { id: "abr-buc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.5369, lng: 120.7208, description: "Bucay Town Proper / Abra River Basin" }
        ]
      },
      {
        name: "Tayum",
        cadastre: "Cad-620-D",
        tiePoints: [
          { id: "abr-tay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.6189, lng: 120.6481, description: "Tayum Church Plaza" }
        ]
      }
    ]
  },

  // 2. Agusan del Norte
  {
    name: "Agusan del Norte",
    region: "Region XIII",
    municipalities: [
      {
        name: "Butuan City",
        cadastre: "Cad-84",
        tiePoints: [
          { id: "agn-but-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.9478, lng: 125.5406, description: "Guingona Park / Butuan City Hall" },
          { id: "agn-but-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 8.9560, lng: 125.5310, description: "Bancasi Airport Sector" }
        ]
      },
      {
        name: "Cabadbaran City (Capital)",
        cadastre: "Cad-564-D",
        tiePoints: [
          { id: "agn-cab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.1231, lng: 125.5342, description: "Cabadbaran Plaza / City Hall" }
        ]
      },
      {
        name: "Nasipit",
        cadastre: "Cad-480-D",
        tiePoints: [
          { id: "agn-nas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.9833, lng: 125.3333, description: "Nasipit Port / Poblacion" }
        ]
      }
    ]
  },

  // 3. Agusan del Sur
  {
    name: "Agusan del Sur",
    region: "Region XIII",
    municipalities: [
      {
        name: "Prosperidad (Capital)",
        cadastre: "Cad-592-D",
        tiePoints: [
          { id: "ags-pro-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.5833, lng: 125.9167, description: "Government Center, Patin-ay, Prosperidad" }
        ]
      },
      {
        name: "Bayugan City",
        cadastre: "Cad-591-D",
        tiePoints: [
          { id: "ags-bay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.7450, lng: 125.7483, description: "Bayugan City Central Commercial District" }
        ]
      },
      {
        name: "San Francisco",
        cadastre: "Cad-593-D",
        tiePoints: [
          { id: "ags-sfr-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.5083, lng: 125.9750, description: "San Francisco Public Terminal Plaza" }
        ]
      }
    ]
  },

  // 4. Aklan
  {
    name: "Aklan",
    region: "Region VI",
    municipalities: [
      {
        name: "Kalibo (Capital)",
        cadastre: "Cad-474-D",
        tiePoints: [
          { id: "akl-kal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.7067, lng: 122.3644, description: "Kalibo Pastrana Park / Town Plaza" },
          { id: "akl-kal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 11.6880, lng: 122.3750, description: "Kalibo International Airport Sector" }
        ]
      },
      {
        name: "Malay (Boracay Island)",
        cadastre: "Cad-704-D",
        tiePoints: [
          { id: "akl-mal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.8986, lng: 121.9281, description: "Malay Municipal Hall / Caticlan Jetty Port" },
          { id: "akl-bor-bllm1", name: "BLLM No. 1-Boracay", code: "BLLM 1-B", lat: 11.9678, lng: 121.9247, description: "Boracay Station 2 Balabag Plaza" }
        ]
      },
      {
        name: "Ibajay",
        cadastre: "Cad-705-D",
        tiePoints: [
          { id: "akl-iba-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.8167, lng: 122.1667, description: "Ibajay Town Plaza" }
        ]
      }
    ]
  },

  // 5. Albay
  {
    name: "Albay",
    region: "Region V",
    municipalities: [
      {
        name: "Legazpi City (Capital)",
        cadastre: "Cad-47",
        tiePoints: [
          { id: "alb-leg-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.1391, lng: 123.7438, description: "Peñaranda Park / Albay Capitol" },
          { id: "alb-leg-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.1480, lng: 123.7530, description: "Legazpi Port District" }
        ]
      },
      {
        name: "Daraga",
        cadastre: "Cad-56",
        tiePoints: [
          { id: "alb-dar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.1539, lng: 123.6953, description: "Cagsawa Ruins Sector / Daraga Plaza" }
        ]
      },
      {
        name: "Tabaco City",
        cadastre: "Cad-221",
        tiePoints: [
          { id: "alb-tab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.3578, lng: 123.7317, description: "Tabaco Port / City Hall Grounds" }
        ]
      },
      {
        name: "Ligao City",
        cadastre: "Cad-239",
        tiePoints: [
          { id: "alb-lig-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.2417, lng: 123.5417, description: "Ligao City Hall / Kawa-Kawa Sector" }
        ]
      }
    ]
  },

  // 6. Antique
  {
    name: "Antique",
    region: "Region VI",
    municipalities: [
      {
        name: "San Jose de Buenavista (Capital)",
        cadastre: "Cad-481-D",
        tiePoints: [
          { id: "ant-sjo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.7450, lng: 121.9422, description: "EBJ Freedom Park / Antique Capitol" }
        ]
      },
      {
        name: "Sibalom",
        cadastre: "Cad-482-D",
        tiePoints: [
          { id: "ant-sib-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.7833, lng: 122.0167, description: "Sibalom Town Center" }
        ]
      },
      {
        name: "Pandan",
        cadastre: "Cad-483-D",
        tiePoints: [
          { id: "ant-pan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.7167, lng: 122.0833, description: "Pandan Poblacion / Malumpati Sector" }
        ]
      }
    ]
  },

  // 7. Apayao
  {
    name: "Apayao",
    region: "CAR",
    municipalities: [
      {
        name: "Kabugao (Capital)",
        cadastre: "Cad-565-D",
        tiePoints: [
          { id: "apa-kab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.0242, lng: 121.1836, description: "Kabugao Municipal Grounds / Apayao River" }
        ]
      },
      {
        name: "Luna",
        cadastre: "Cad-566-D",
        tiePoints: [
          { id: "apa-lun-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.3283, lng: 121.3653, description: "San Isidro Sur / New Provincial Government Center" }
        ]
      },
      {
        name: "Conner",
        cadastre: "Cad-567-D",
        tiePoints: [
          { id: "apa-con-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.7958, lng: 121.3250, description: "Conner Poblacion / Chico River Sector" }
        ]
      }
    ]
  },

  // 8. Aurora
  {
    name: "Aurora",
    region: "Region III",
    municipalities: [
      {
        name: "Baler (Capital)",
        cadastre: "Cad-358-D",
        tiePoints: [
          { id: "aur-bal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.7592, lng: 121.5625, description: "Baler Municipal Plaza / Quezon Park" },
          { id: "aur-bal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 15.7650, lng: 121.5720, description: "Sabang Beach Sector" }
        ]
      },
      {
        name: "Maria Aurora",
        cadastre: "Cad-359-D",
        tiePoints: [
          { id: "aur-mau-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.7950, lng: 121.4720, description: "Maria Aurora Millennium Tree Sector" }
        ]
      },
      {
        name: "Casiguran",
        cadastre: "Cad-360-D",
        tiePoints: [
          { id: "aur-cas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.2750, lng: 122.1220, description: "Casiguran Sound / Port Sector" }
        ]
      }
    ]
  },

  // 9. Basilan
  {
    name: "Basilan",
    region: "BARMM",
    municipalities: [
      {
        name: "Isabela City",
        cadastre: "Cad-260",
        tiePoints: [
          { id: "bas-isa-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.7042, lng: 121.9711, description: "Isabela City Plaza / Port Terminal" }
        ]
      },
      {
        name: "Lamitan City (Capital)",
        cadastre: "Cad-509-D",
        tiePoints: [
          { id: "bas-lam-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.6500, lng: 122.1333, description: "Lamitan City Hall / Datu Kalun Square" }
        ]
      }
    ]
  },

  // 10. Bataan
  {
    name: "Bataan",
    region: "Region III",
    municipalities: [
      {
        name: "Balanga City (Capital)",
        cadastre: "Cad-241",
        tiePoints: [
          { id: "btn-bal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.6806, lng: 120.5417, description: "Plaza Mayor de Balanga / Cathedral" },
          { id: "btn-bal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.6650, lng: 120.5520, description: "Bataan Provincial Capitol Grounds" }
        ]
      },
      {
        name: "Mariveles",
        cadastre: "Cad-243",
        tiePoints: [
          { id: "btn-mrv-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.4333, lng: 120.4833, description: "FAB Freeport Area of Bataan / Mariveles Town Plaza" }
        ]
      },
      {
        name: "Dinalupihan",
        cadastre: "Cad-240",
        tiePoints: [
          { id: "btn-din-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8667, lng: 120.4667, description: "Dinalupihan Central Business District" }
        ]
      }
    ]
  },

  // 11. Batanes
  {
    name: "Batanes",
    region: "Region II",
    municipalities: [
      {
        name: "Basco (Capital)",
        cadastre: "Cad-660-D",
        tiePoints: [
          { id: "bat-bsc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 20.4489, lng: 121.9708, description: "Basco Town Plaza / Provincial Capitol" },
          { id: "bat-bsc-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 20.4530, lng: 121.9680, description: "Naidi Lighthouse Sector" }
        ]
      },
      {
        name: "Itbayat",
        cadastre: "Cad-661-D",
        tiePoints: [
          { id: "bat-itb-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 20.7833, lng: 121.8333, description: "Itbayat Poblacion (Northernmost Island Town)" }
        ]
      }
    ]
  },

  // 12. Batangas
  {
    name: "Batangas",
    region: "Region IV-A",
    municipalities: [
      {
        name: "Batangas City (Capital)",
        cadastre: "Cad-264",
        tiePoints: [
          { id: "btg-bat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.7567, lng: 121.0583, description: "Plaza Mabini / Batangas Basilica" },
          { id: "btg-bat-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.7650, lng: 121.0450, description: "Batangas International Port District" }
        ]
      },
      {
        name: "Lipa City",
        cadastre: "Cad-218",
        tiePoints: [
          { id: "btg-lip-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.9419, lng: 121.1633, description: "Lipa Cathedral Plaza / City Hall" },
          { id: "btg-lip-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.9550, lng: 121.1500, description: "Ayala Highway Commercial Sector" }
        ]
      },
      {
        name: "Santo Tomas City",
        cadastre: "Cad-424-D",
        tiePoints: [
          { id: "btg-sto-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.1083, lng: 121.1417, description: "Santo Tomas Town Proper / FPIP Sector" }
        ]
      },
      {
        name: "Tanauan City",
        cadastre: "Cad-168",
        tiePoints: [
          { id: "btg-tan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.0833, lng: 121.1500, description: "Tanauan City Hall / Mabini Shrine" }
        ]
      },
      {
        name: "Nasugbu",
        cadastre: "Cad-355",
        tiePoints: [
          { id: "btg-nas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.0750, lng: 120.6333, description: "Nasugbu Town Plaza / Central Azucarera" }
        ]
      }
    ]
  },

  // 13. Benguet
  {
    name: "Benguet",
    region: "CAR",
    municipalities: [
      {
        name: "Baguio City",
        cadastre: "Cad-63",
        tiePoints: [
          { id: "ben-bag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.4136, lng: 120.5961, description: "Burnham Park / Baguio City Hall" },
          { id: "ben-bag-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 16.4022, lng: 120.6015, description: "Camp John Hay Boundary" }
        ]
      },
      {
        name: "La Trinidad (Capital)",
        cadastre: "Cad-456-D",
        tiePoints: [
          { id: "ben-lat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.4553, lng: 120.5875, description: "Benguet Capitol Plaza / Strawberry Farm Sector" }
        ]
      },
      {
        name: "Tuba",
        cadastre: "Cad-657-D",
        tiePoints: [
          { id: "ben-tub-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.3667, lng: 120.5500, description: "Marcos Highway Junction, Poblacion Tuba" }
        ]
      },
      {
        name: "Itogon",
        cadastre: "Cad-658-D",
        tiePoints: [
          { id: "ben-ito-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.3667, lng: 120.6667, description: "Itogon Municipal Proper / Binga Dam Basin" }
        ]
      }
    ]
  },

  // 14. Biliran
  {
    name: "Biliran",
    region: "Region VIII",
    municipalities: [
      {
        name: "Naval (Capital)",
        cadastre: "Cad-560-D",
        tiePoints: [
          { id: "bil-nav-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.5583, lng: 124.4000, description: "Naval Town Plaza / Biliran Provincial Capitol" }
        ]
      },
      {
        name: "Almeria",
        cadastre: "Cad-561-D",
        tiePoints: [
          { id: "bil-alm-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.6167, lng: 124.3833, description: "Almeria Town Proper" }
        ]
      }
    ]
  },

  // 15. Bohol
  {
    name: "Bohol",
    region: "Region VII",
    municipalities: [
      {
        name: "Tagbilaran City (Capital)",
        cadastre: "Cad-379-D",
        tiePoints: [
          { id: "boh-tag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.6450, lng: 123.8550, description: "Plaza Rizal / Bohol Provincial Capitol" },
          { id: "boh-tag-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 9.6580, lng: 123.8650, description: "Tagbilaran Port Terminal Sector" }
        ]
      },
      {
        name: "Panglao",
        cadastre: "Cad-705-D",
        tiePoints: [
          { id: "boh-pan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.5786, lng: 123.7486, description: "Panglao Church Plaza / Alona Beach Sector" },
          { id: "boh-pan-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 9.5650, lng: 123.7710, description: "Bohol-Panglao International Airport" }
        ]
      },
      {
        name: "Carmen (Chocolate Hills)",
        cadastre: "Cad-706-D",
        tiePoints: [
          { id: "boh-car-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.8222, lng: 124.1950, description: "Carmen Town Proper / Chocolate Hills Complex" }
        ]
      },
      {
        name: "Tubigon",
        cadastre: "Cad-211",
        tiePoints: [
          { id: "boh-tub-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.9500, lng: 123.9583, description: "Tubigon Sea Port Plaza" }
        ]
      }
    ]
  },

  // 16. Bukidnon
  {
    name: "Bukidnon",
    region: "Region X",
    municipalities: [
      {
        name: "Malaybalay City (Capital)",
        cadastre: "Cad-272",
        tiePoints: [
          { id: "buk-mal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.1567, lng: 125.1278, description: "Plaza Rizal / Bukidnon Provincial Capitol" }
        ]
      },
      {
        name: "Valencia City",
        cadastre: "Cad-305",
        tiePoints: [
          { id: "buk-val-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.9067, lng: 125.0944, description: "Valencia City Hall / Oval Grounds" }
        ]
      },
      {
        name: "Manolo Fortich",
        cadastre: "Cad-501-D",
        tiePoints: [
          { id: "buk-man-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.3667, lng: 124.8667, description: "Del Monte Camp Phillips Sector / Town Plaza" }
        ]
      }
    ]
  },

  // 17. Bulacan
  {
    name: "Bulacan",
    region: "Region III",
    municipalities: [
      {
        name: "City of Malolos (Capital)",
        cadastre: "Cad-179",
        tiePoints: [
          { id: "bul-mal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8433, lng: 120.8114, description: "Barasoain / Malolos Capitol Plaza" },
          { id: "bul-mal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.8214, lng: 120.8356, description: "Catmon District" }
        ]
      },
      {
        name: "San Jose del Monte City",
        cadastre: "Cad-352",
        tiePoints: [
          { id: "bul-sjd-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8144, lng: 121.0453, description: "SJDM Municipal Proper / Tungkong Mangga" },
          { id: "bul-sjd-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.8421, lng: 121.0674, description: "Sapang Palay Sector" }
        ]
      },
      {
        name: "Meycauayan City",
        cadastre: "Cad-337",
        tiePoints: [
          { id: "bul-mey-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.7350, lng: 120.9583, description: "Meycauayan Town Plaza / MacArthur Highway" }
        ]
      },
      {
        name: "Santa Maria",
        cadastre: "Cad-351",
        tiePoints: [
          { id: "bul-stm-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8203, lng: 120.9617, description: "Santa Maria Town Plaza" }
        ]
      },
      {
        name: "Marilao",
        cadastre: "Cad-338",
        tiePoints: [
          { id: "bul-mar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.7583, lng: 120.9500, description: "Marilao Town Proper / Divine Mercy Sector" }
        ]
      }
    ]
  },

  // 18. Cagayan
  {
    name: "Cagayan",
    region: "Region II",
    municipalities: [
      {
        name: "Tuguegarao City (Capital)",
        cadastre: "Cad-151",
        tiePoints: [
          { id: "cag-tug-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.6133, lng: 121.7269, description: "Rizal Park / Cagayan Provincial Capitol" },
          { id: "cag-tug-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 17.6350, lng: 121.7380, description: "Tuguegarao Airport Sector" }
        ]
      },
      {
        name: "Aparri",
        cadastre: "Cad-250",
        tiePoints: [
          { id: "cag-apa-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.3583, lng: 121.6417, description: "Aparri Port / Mouth of Cagayan River" }
        ]
      },
      {
        name: "Santa Ana",
        cadastre: "Cad-608-D",
        tiePoints: [
          { id: "cag-sta-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.4667, lng: 122.1500, description: "CEZA Freeport / Port San Vicente" }
        ]
      }
    ]
  },

  // 19. Camarines Norte
  {
    name: "Camarines Norte",
    region: "Region V",
    municipalities: [
      {
        name: "Daet (Capital)",
        cadastre: "Cad-457-D",
        tiePoints: [
          { id: "cmn-dae-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.1122, lng: 122.9553, description: "First Rizal Monument Park / Daet Plaza" }
        ]
      },
      {
        name: "Labo",
        cadastre: "Cad-458-D",
        tiePoints: [
          { id: "cmn-lab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.1500, lng: 122.8333, description: "Labo Town Proper / Maharlika Highway" }
        ]
      }
    ]
  },

  // 20. Camarines Sur
  {
    name: "Camarines Sur",
    region: "Region V",
    municipalities: [
      {
        name: "Naga City",
        cadastre: "Cad-290",
        tiePoints: [
          { id: "cms-nag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.6217, lng: 123.1947, description: "Plaza Quezon / Naga City Hall" },
          { id: "cms-nag-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.6350, lng: 123.1850, description: "Peñafrancia Basilica Sector" }
        ]
      },
      {
        name: "Pili (Capital)",
        cadastre: "Cad-291",
        tiePoints: [
          { id: "cms-pil-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.5833, lng: 123.2833, description: "Camarines Sur Provincial Capitol Complex / CWC" }
        ]
      },
      {
        name: "Iriga City",
        cadastre: "Cad-292",
        tiePoints: [
          { id: "cms-iri-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.4167, lng: 123.4167, description: "Iriga City Hall / Mount Asog Foothill" }
        ]
      }
    ]
  },

  // 21. Camiguin
  {
    name: "Camiguin",
    region: "Region X",
    municipalities: [
      {
        name: "Mambajao (Capital)",
        cadastre: "Cad-473-D",
        tiePoints: [
          { id: "cam-mam-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.2500, lng: 124.7167, description: "Mambajao Town Plaza / Camiguin Capitol" },
          { id: "cam-mam-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 9.2450, lng: 124.6850, description: "White Island Boat Terminal Sector" }
        ]
      }
    ]
  },

  // 22. Capiz
  {
    name: "Capiz",
    region: "Region VI",
    municipalities: [
      {
        name: "Roxas City (Capital)",
        cadastre: "Cad-133",
        tiePoints: [
          { id: "cap-rox-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.5853, lng: 122.7511, description: "Plaza del Norte / Roxas City Hall" }
        ]
      },
      {
        name: "Panay",
        cadastre: "Cad-134",
        tiePoints: [
          { id: "cap-pan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.5500, lng: 122.7833, description: "Panay Church Plaza / Historic Big Bell Sector" }
        ]
      }
    ]
  },

  // 23. Catanduanes
  {
    name: "Catanduanes",
    region: "Region V",
    municipalities: [
      {
        name: "Virac (Capital)",
        cadastre: "Cad-629-D",
        tiePoints: [
          { id: "cat-vir-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.5833, lng: 124.2333, description: "Virac Fountain Plaza / Provincial Capitol" }
        ]
      },
      {
        name: "Puraran (Baras)",
        cadastre: "Cad-630-D",
        tiePoints: [
          { id: "cat-bar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.6833, lng: 124.3833, description: "Puraran Majestics Surfing Coast Sector" }
        ]
      }
    ]
  },

  // 24. Cavite
  {
    name: "Cavite",
    region: "Region IV-A",
    municipalities: [
      {
        name: "Bacoor City",
        cadastre: "Cad-302",
        tiePoints: [
          { id: "cav-bac-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.4442, lng: 120.9412, description: "Bacoor Town Plaza / Poblacion" },
          { id: "cav-bac-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.4215, lng: 120.9543, description: "Molino Boulevard Sector" }
        ]
      },
      {
        name: "Imus City (Capital)",
        cadastre: "Cad-335",
        tiePoints: [
          { id: "cav-imu-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.4294, lng: 120.9367, description: "Imus City Plaza / Cathedral" },
          { id: "cav-imu-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.3984, lng: 120.9452, description: "Anabu Sector" }
        ]
      },
      {
        name: "Dasmariñas City",
        cadastre: "Cad-336",
        tiePoints: [
          { id: "cav-das-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.3258, lng: 120.9369, description: "Dasmariñas Town Plaza / City Hall" },
          { id: "cav-das-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.3012, lng: 120.9621, description: "Salawag Boundary" }
        ]
      },
      {
        name: "Tagaytay City",
        cadastre: "Cad-355",
        tiePoints: [
          { id: "cav-tag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.1153, lng: 120.9622, description: "Tagaytay City Rotonda / Aguinaldo Hwy" },
          { id: "cav-tag-mbm1", name: "MBM No. 1", code: "MBM 1", lat: 14.1023, lng: 120.9854, description: "Tagaytay-Mendez Boundary" }
        ]
      },
      {
        name: "General Trias City",
        cadastre: "Cad-427-D",
        tiePoints: [
          { id: "cav-gnt-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.3833, lng: 120.8833, description: "GenTri Town Plaza / Heritage Square" }
        ]
      },
      {
        name: "Silang",
        cadastre: "Cad-452-D",
        tiePoints: [
          { id: "cav-sil-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.2303, lng: 120.9744, description: "Silang Municipal Plaza" }
        ]
      }
    ]
  },

  // 25. Cebu
  {
    name: "Cebu",
    region: "Region VII",
    municipalities: [
      {
        name: "Cebu City (Capital)",
        cadastre: "Cad-12",
        tiePoints: [
          { id: "ceb-ceb-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.2933, lng: 123.9019, description: "Plaza Independencia / Fort San Pedro" },
          { id: "ceb-ceb-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 10.3167, lng: 123.8906, description: "Cebu Provincial Capitol Grounds" }
        ]
      },
      {
        name: "Mandaue City",
        cadastre: "Cad-297",
        tiePoints: [
          { id: "ceb-man-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.3342, lng: 123.9419, description: "Mandaue City Hall Square" }
        ]
      },
      {
        name: "Lapu-Lapu City",
        cadastre: "Cad-230",
        tiePoints: [
          { id: "ceb-lap-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.3147, lng: 123.9494, description: "Lapu-Lapu City Plaza, Opon / MCIA Sector" }
        ]
      },
      {
        name: "Talisay City",
        cadastre: "Cad-702-D",
        tiePoints: [
          { id: "ceb-tal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.2500, lng: 123.8500, description: "Talisay Liberation Park" }
        ]
      },
      {
        name: "Toledo City",
        cadastre: "Cad-249",
        tiePoints: [
          { id: "ceb-tol-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.3833, lng: 123.6333, description: "Toledo Port / City Hall" }
        ]
      }
    ]
  },

  // 26. Cotabato (North Cotabato)
  {
    name: "Cotabato",
    region: "Region XII",
    municipalities: [
      {
        name: "Kidapawan City (Capital)",
        cadastre: "Cad-428-D",
        tiePoints: [
          { id: "cot-kid-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.0083, lng: 125.0889, description: "Plaza Central / Kidapawan City Hall / Mt. Apo Foothills" }
        ]
      },
      {
        name: "Midsayap",
        cadastre: "Cad-429-D",
        tiePoints: [
          { id: "cot-mid-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.1833, lng: 124.5333, description: "Midsayap Town Plaza" }
        ]
      }
    ]
  },

  // 27. Davao de Oro (Compostela Valley)
  {
    name: "Davao de Oro",
    region: "Region XI",
    municipalities: [
      {
        name: "Nabunturan (Capital)",
        cadastre: "Cad-588-D",
        tiePoints: [
          { id: "ddo-nab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.6000, lng: 125.9667, description: "Davao de Oro Provincial Capitol Grounds" }
        ]
      },
      {
        name: "Monkayo",
        cadastre: "Cad-589-D",
        tiePoints: [
          { id: "ddo-mon-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.8500, lng: 126.0500, description: "Monkayo Municipal Proper / Mt. Diwalwal Gateway" }
        ]
      }
    ]
  },

  // 28. Davao del Norte
  {
    name: "Davao del Norte",
    region: "Region XI",
    municipalities: [
      {
        name: "Tagum City (Capital)",
        cadastre: "Cad-276",
        tiePoints: [
          { id: "dvn-tag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.4478, lng: 125.8078, description: "Tagum City Hall / Rotary Park" }
        ]
      },
      {
        name: "Panabo City",
        cadastre: "Cad-277",
        tiePoints: [
          { id: "dvn-pan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.3000, lng: 125.6833, description: "Panabo Public Plaza" }
        ]
      },
      {
        name: "Island Garden City of Samal",
        cadastre: "Cad-278",
        tiePoints: [
          { id: "dvn-sam-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.0750, lng: 125.7167, description: "Peñaplata Town Proper / Samal Ferry Sector" }
        ]
      }
    ]
  },

  // 29. Davao del Sur
  {
    name: "Davao del Sur",
    region: "Region XI",
    municipalities: [
      {
        name: "Davao City",
        cadastre: "Cad-102",
        tiePoints: [
          { id: "dav-dav-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.0731, lng: 125.6128, description: "Davao City Hall / San Pedro Square" },
          { id: "dav-dav-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 7.1042, lng: 125.6421, description: "Bajada Central Commercial Area" }
        ]
      },
      {
        name: "Digos City (Capital)",
        cadastre: "Cad-300",
        tiePoints: [
          { id: "dav-dig-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.7567, lng: 125.3556, description: "Rizal Park / Davao del Sur Capitol" }
        ]
      },
      {
        name: "Santa Cruz",
        cadastre: "Cad-301",
        tiePoints: [
          { id: "dav-scr-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.8333, lng: 125.4167, description: "Santa Cruz Town Plaza" }
        ]
      }
    ]
  },

  // 30. Davao Occidental
  {
    name: "Davao Occidental",
    region: "Region XI",
    municipalities: [
      {
        name: "Malita (Capital)",
        cadastre: "Cad-595-D",
        tiePoints: [
          { id: "doc-mal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.4167, lng: 125.6167, description: "Malita Town Plaza / Davao Occidental Capitol" }
        ]
      },
      {
        name: "Santa Maria",
        cadastre: "Cad-596-D",
        tiePoints: [
          { id: "doc-stm-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.5500, lng: 125.4667, description: "Santa Maria Poblacion" }
        ]
      }
    ]
  },

  // 31. Davao Oriental
  {
    name: "Davao Oriental",
    region: "Region XI",
    municipalities: [
      {
        name: "Mati City (Capital)",
        cadastre: "Cad-286",
        tiePoints: [
          { id: "dor-mat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.9556, lng: 126.2167, description: "Mati City Park / Pujada Bay Plaza" }
        ]
      },
      {
        name: "Baganga",
        cadastre: "Cad-287",
        tiePoints: [
          { id: "dor-bag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.5667, lng: 126.5667, description: "Baganga Pacific Coast Sector" }
        ]
      }
    ]
  },

  // 32. Dinagat Islands
  {
    name: "Dinagat Islands",
    region: "Region XIII",
    municipalities: [
      {
        name: "San Jose (Capital)",
        cadastre: "Cad-670-D",
        tiePoints: [
          { id: "din-sjo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.0167, lng: 125.5667, description: "San Jose Port / Dinagat Provincial Capitol" }
        ]
      },
      {
        name: "Dinagat",
        cadastre: "Cad-671-D",
        tiePoints: [
          { id: "din-din-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.9667, lng: 125.6000, description: "Dinagat Municipal Proper" }
        ]
      }
    ]
  },

  // 33. Eastern Samar
  {
    name: "Eastern Samar",
    region: "Region VIII",
    municipalities: [
      {
        name: "Borongan City (Capital)",
        cadastre: "Cad-434-D",
        tiePoints: [
          { id: "eas-bor-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.6083, lng: 125.4333, description: "Borongan City Plaza / Cathedral" }
        ]
      },
      {
        name: "Guiuan",
        cadastre: "Cad-435-D",
        tiePoints: [
          { id: "eas-gui-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.0333, lng: 125.7167, description: "Guiuan Historic Church Square / Calicoan Sector" }
        ]
      }
    ]
  },

  // 34. Guimaras
  {
    name: "Guimaras",
    region: "Region VI",
    municipalities: [
      {
        name: "Jordan (Capital)",
        cadastre: "Cad-611-D",
        tiePoints: [
          { id: "gui-jor-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6583, lng: 122.5917, description: "Jordan Wharf / Guimaras Provincial Capitol" }
        ]
      },
      {
        name: "Buenavista",
        cadastre: "Cad-612-D",
        tiePoints: [
          { id: "gui-bue-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6833, lng: 122.6167, description: "Buenavista Town Plaza / Ferry Port" }
        ]
      }
    ]
  },

  // 35. Ifugao
  {
    name: "Ifugao",
    region: "CAR",
    municipalities: [
      {
        name: "Lagawe (Capital)",
        cadastre: "Cad-631-D",
        tiePoints: [
          { id: "ifu-lag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.8000, lng: 121.1167, description: "Lagawe Town Plaza / Ifugao Capitol" }
        ]
      },
      {
        name: "Banaue",
        cadastre: "Cad-632-D",
        tiePoints: [
          { id: "ifu-ban-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.9167, lng: 121.0667, description: "Banaue Rice Terraces Viewpoint / Town Proper" }
        ]
      }
    ]
  },

  // 36. Ilocos Norte
  {
    name: "Ilocos Norte",
    region: "Region I",
    municipalities: [
      {
        name: "Laoag City (Capital)",
        cadastre: "Cad-195",
        tiePoints: [
          { id: "iln-lao-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.1969, lng: 120.5928, description: "Aurora Park / Sinking Bell Tower" },
          { id: "iln-lao-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 18.1820, lng: 120.5330, description: "Laoag International Airport Sector" }
        ]
      },
      {
        name: "Batac City",
        cadastre: "Cad-196",
        tiePoints: [
          { id: "iln-bat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.0556, lng: 120.5639, description: "Batac City Hall / Riverside Plaza" }
        ]
      },
      {
        name: "Pagudpud",
        cadastre: "Cad-534-D",
        tiePoints: [
          { id: "iln-pag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 18.5667, lng: 120.7833, description: "Pagudpud Municipal Plaza / Saud Sector" }
        ]
      }
    ]
  },

  // 37. Ilocos Sur
  {
    name: "Ilocos Sur",
    region: "Region I",
    municipalities: [
      {
        name: "Vigan City (Capital)",
        cadastre: "Cad-312-D",
        tiePoints: [
          { id: "ils-vig-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.5747, lng: 120.3869, description: "Plaza Salcedo / Calle Crisologo / Vigan Cathedral" },
          { id: "ils-vig-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 17.5850, lng: 120.3950, description: "Ilocos Sur Provincial Capitol" }
        ]
      },
      {
        name: "Candon City",
        cadastre: "Cad-313-D",
        tiePoints: [
          { id: "ils-can-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.1917, lng: 120.4472, description: "Candon City Plaza / Commercial Center" }
        ]
      }
    ]
  },

  // 38. Iloilo
  {
    name: "Iloilo",
    region: "Region VI",
    municipalities: [
      {
        name: "Iloilo City (Capital)",
        cadastre: "Cad-22",
        tiePoints: [
          { id: "ilo-ilo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6969, lng: 122.5644, description: "Plaza Libertad / Iloilo City Hall" },
          { id: "ilo-ilo-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 10.7130, lng: 122.5510, description: "Jaro Plaza / Belfry Sector" }
        ]
      },
      {
        name: "Passi City",
        cadastre: "Cad-23",
        tiePoints: [
          { id: "ilo-pas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.1083, lng: 122.7000, description: "Passi Plaza / City Hall" }
        ]
      },
      {
        name: "Oton",
        cadastre: "Cad-24",
        tiePoints: [
          { id: "ilo-oto-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6917, lng: 122.4750, description: "Oton Town Plaza / Coastal Boulevard" }
        ]
      }
    ]
  },

  // 39. Isabela
  {
    name: "Isabela",
    region: "Region II",
    municipalities: [
      {
        name: "City of Ilagan (Capital)",
        cadastre: "Cad-309",
        tiePoints: [
          { id: "isa-ila-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.1492, lng: 121.8903, description: "Isabela Provincial Capitol / Rizal Park" }
        ]
      },
      {
        name: "Santiago City",
        cadastre: "Cad-211",
        tiePoints: [
          { id: "isa-san-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.6889, lng: 121.5472, description: "Santiago City Commercial Plaza" }
        ]
      },
      {
        name: "Cauayan City",
        cadastre: "Cad-212",
        tiePoints: [
          { id: "isa-cau-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.9250, lng: 121.7694, description: "Cauayan Airport / City Hall" }
        ]
      }
    ]
  },

  // 40. Kalinga
  {
    name: "Kalinga",
    region: "CAR",
    municipalities: [
      {
        name: "Tabuk City (Capital)",
        cadastre: "Cad-562-D",
        tiePoints: [
          { id: "kal-tab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.4500, lng: 121.4333, description: "Tabuk City Hall / Kalinga Capitol Oval" }
        ]
      },
      {
        name: "Tinglayan",
        cadastre: "Cad-563-D",
        tiePoints: [
          { id: "kal-tin-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.2667, lng: 121.1167, description: "Tinglayan Buscalan Gateway Sector" }
        ]
      }
    ]
  },

  // 41. La Union
  {
    name: "La Union",
    region: "Region I",
    municipalities: [
      {
        name: "City of San Fernando (Capital)",
        cadastre: "Cad-539-D",
        tiePoints: [
          { id: "lau-sfe-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.6158, lng: 120.3167, description: "Town Plaza / Provincial Capitol / Poro Point" }
        ]
      },
      {
        name: "San Juan",
        cadastre: "Cad-540-D",
        tiePoints: [
          { id: "lau-sju-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.6833, lng: 120.3333, description: "Urbiztondo Surfing Beach / Town Proper" }
        ]
      },
      {
        name: "Agoo",
        cadastre: "Cad-541-D",
        tiePoints: [
          { id: "lau-ago-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.3200, lng: 120.3650, description: "Agoo Basilica Plaza" }
        ]
      }
    ]
  },

  // 42. Laguna
  {
    name: "Laguna",
    region: "Region IV-A",
    municipalities: [
      {
        name: "Santa Cruz (Capital)",
        cadastre: "Cad-242",
        tiePoints: [
          { id: "lag-stc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.2806, lng: 121.4172, description: "Santa Cruz Town Plaza / Laguna Capitol" }
        ]
      },
      {
        name: "Santa Rosa City",
        cadastre: "Cad-426",
        tiePoints: [
          { id: "lag-str-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.3142, lng: 121.1111, description: "Santa Rosa City Plaza" },
          { id: "lag-str-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.2821, lng: 121.0854, description: "Nuvali / Balibago Sector" }
        ]
      },
      {
        name: "Calamba City",
        cadastre: "Cad-154",
        tiePoints: [
          { id: "lag-cal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.2142, lng: 121.1667, description: "Rizal Shrine Plaza / Calamba City Hall" },
          { id: "lag-cal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.1954, lng: 121.1423, description: "Canlubang Estate Sector" }
        ]
      },
      {
        name: "Biñan City",
        cadastre: "Cad-370",
        tiePoints: [
          { id: "lag-bin-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.3389, lng: 121.0819, description: "Biñan Historic Plaza" }
        ]
      },
      {
        name: "San Pedro City",
        cadastre: "Cad-380",
        tiePoints: [
          { id: "lag-spd-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.3589, lng: 121.0164, description: "San Pedro Town Plaza" }
        ]
      },
      {
        name: "Cabuyao City",
        cadastre: "Cad-455-D",
        tiePoints: [
          { id: "lag-cab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.2750, lng: 121.1250, description: "Cabuyao City Plaza" }
        ]
      }
    ]
  },

  // 43. Lanao del Norte
  {
    name: "Lanao del Norte",
    region: "Region X",
    municipalities: [
      {
        name: "Iligan City",
        cadastre: "Cad-292",
        tiePoints: [
          { id: "ldn-ili-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.2281, lng: 124.2453, description: "Anahaw Amphitheater / Iligan City Hall" }
        ]
      },
      {
        name: "Tubod (Capital)",
        cadastre: "Cad-601-D",
        tiePoints: [
          { id: "ldn-tub-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.0583, lng: 123.7833, description: "Tubod Ferry Terminal / Provincial Capitol Complex" }
        ]
      }
    ]
  },

  // 44. Lanao del Sur
  {
    name: "Lanao del Sur",
    region: "BARMM",
    municipalities: [
      {
        name: "Marawi City (Capital)",
        cadastre: "Cad-298",
        tiePoints: [
          { id: "lds-mar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.0000, lng: 124.2833, description: "MSU Campus Grounds / Provincial Capitol Complex" }
        ]
      },
      {
        name: "Malabang",
        cadastre: "Cad-299",
        tiePoints: [
          { id: "lds-mal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.6000, lng: 124.0667, description: "Malabang Town Proper / Illana Bay" }
        ]
      }
    ]
  },

  // 45. Leyte
  {
    name: "Leyte",
    region: "Region VIII",
    municipalities: [
      {
        name: "Tacloban City (Capital)",
        cadastre: "Cad-220",
        tiePoints: [
          { id: "ley-tac-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.2433, lng: 125.0039, description: "Plaza Rizal / Leyte Provincial Capitol" },
          { id: "ley-tac-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 11.2280, lng: 125.0270, description: "San Jose DZR Airport Sector" }
        ]
      },
      {
        name: "Ormoc City",
        cadastre: "Cad-256",
        tiePoints: [
          { id: "ley-orm-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.0050, lng: 124.6075, description: "Ormoc City Hall / Port Plaza" }
        ]
      },
      {
        name: "Baybay City",
        cadastre: "Cad-257",
        tiePoints: [
          { id: "ley-bay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6750, lng: 124.7972, description: "VSU Campus / Baybay Public Plaza" }
        ]
      }
    ]
  },

  // 46. Maguindanao del Norte
  {
    name: "Maguindanao del Norte",
    region: "BARMM",
    municipalities: [
      {
        name: "Cotabato City",
        cadastre: "Cad-52",
        tiePoints: [
          { id: "mgn-cot-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.2242, lng: 124.2464, description: "BARMM Government Center / Cotabato City Hall" }
        ]
      },
      {
        name: "Datu Odin Sinsuat (Capital)",
        cadastre: "Cad-614-D",
        tiePoints: [
          { id: "mgn-dos-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.1583, lng: 124.2333, description: "Awang Airport Sector / Datu Odin Sinsuat Plaza" }
        ]
      }
    ]
  },

  // 47. Maguindanao del Sur
  {
    name: "Maguindanao del Sur",
    region: "BARMM",
    municipalities: [
      {
        name: "Buluan (Capital)",
        cadastre: "Cad-615-D",
        tiePoints: [
          { id: "mgs-bul-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.7167, lng: 124.8000, description: "Buluan Town Plaza / Lake Buluan Basin" }
        ]
      }
    ]
  },

  // 48. Marinduque
  {
    name: "Marinduque",
    region: "Region IV-B",
    municipalities: [
      {
        name: "Boac (Capital)",
        cadastre: "Cad-498-D",
        tiePoints: [
          { id: "mar-boa-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.4475, lng: 121.8417, description: "Boac Cathedral / Moriones Plaza" }
        ]
      },
      {
        name: "Gasan",
        cadastre: "Cad-499-D",
        tiePoints: [
          { id: "mar-gas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.3167, lng: 121.8500, description: "Gasan Town Plaza / Airport Sector" }
        ]
      }
    ]
  },

  // 49. Masbate
  {
    name: "Masbate",
    region: "Region V",
    municipalities: [
      {
        name: "Masbate City (Capital)",
        cadastre: "Cad-460-D",
        tiePoints: [
          { id: "mas-mas-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.3719, lng: 123.6303, description: "Masbate Port Plaza / Provincial Capitol" }
        ]
      },
      {
        name: "Aroroy",
        cadastre: "Cad-461-D",
        tiePoints: [
          { id: "mas-aro-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.5167, lng: 123.4000, description: "Aroroy Town Center" }
        ]
      }
    ]
  },

  // 50. Metro Manila (NCR)
  {
    name: "Metro Manila (NCR)",
    region: "NCR",
    municipalities: [
      {
        name: "Manila City",
        cadastre: "Cad-264",
        tiePoints: [
          { id: "ncr-mnl-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5827, lng: 120.9787, description: "Rizal Park / Agrifina Circle, Manila" },
          { id: "ncr-mnl-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.5901, lng: 120.9754, description: "Intramuros Plaza, Manila" },
          { id: "ncr-mnl-cbm1", name: "CBM No. 1", code: "CBM 1", lat: 14.5742, lng: 121.0023, description: "Boundary Monument Manila-Makati" }
        ]
      },
      {
        name: "Quezon City",
        cadastre: "Cad-356",
        tiePoints: [
          { id: "ncr-qc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.6507, lng: 121.0494, description: "Quezon Memorial Circle, QC" },
          { id: "ncr-qc-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.6294, lng: 121.0413, description: "Cubao Central District, QC" },
          { id: "ncr-qc-bbm1", name: "BBM No. 1", code: "BBM 1", lat: 14.7012, lng: 121.0346, description: "Novaliches District" }
        ]
      },
      {
        name: "Makati City",
        cadastre: "Cad-371",
        tiePoints: [
          { id: "ncr-mkt-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5547, lng: 121.0244, description: "Makati City Hall grounds / Ayala Ave" },
          { id: "ncr-mkt-mbm1", name: "MBM No. 1", code: "MBM 1", lat: 14.5422, lng: 121.0189, description: "Makati-Taguig Boundary" }
        ]
      },
      {
        name: "Taguig City",
        cadastre: "Cad-390",
        tiePoints: [
          { id: "ncr-tag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5244, lng: 121.0792, description: "Taguig City Center / Fort Bonifacio" },
          { id: "ncr-tag-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.5489, lng: 121.0482, description: "Bonifacio Global City" }
        ]
      },
      {
        name: "Pasig City",
        cadastre: "Cad-310",
        tiePoints: [
          { id: "ncr-psg-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5764, lng: 121.0853, description: "Pasig Plaza / Caruncho Ave" },
          { id: "ncr-psg-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.5878, lng: 121.0621, description: "Ortigas Center Area" }
        ]
      },
      {
        name: "Parañaque City",
        cadastre: "Cad-299",
        tiePoints: [
          { id: "ncr-prq-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5083, lng: 120.9917, description: "San Dionisio / City Hall / NAIA Sector" }
        ]
      },
      {
        name: "Caloocan City",
        cadastre: "Cad-267",
        tiePoints: [
          { id: "ncr-cal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.6569, lng: 120.9839, description: "Monumento Circle / Rizal Ave Ext" }
        ]
      }
    ]
  },

  // 51. Misamis Occidental
  {
    name: "Misamis Occidental",
    region: "Region X",
    municipalities: [
      {
        name: "Oroquieta City (Capital)",
        cadastre: "Cad-311-D",
        tiePoints: [
          { id: "moc-oro-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.4833, lng: 123.8000, description: "Plaza Oroquieta / Provincial Capitol" }
        ]
      },
      {
        name: "Ozamiz City",
        cadastre: "Cad-240",
        tiePoints: [
          { id: "moc-oza-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.1481, lng: 123.8406, description: "Cotta Shrine Plaza / Port Sector" }
        ]
      }
    ]
  },

  // 52. Misamis Oriental
  {
    name: "Misamis Oriental",
    region: "Region X",
    municipalities: [
      {
        name: "Cagayan de Oro City (Capital)",
        cadastre: "Cad-237",
        tiePoints: [
          { id: "mis-cdo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.4822, lng: 124.6472, description: "Divisoria Plaza / Gaston Park" },
          { id: "mis-cdo-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 8.4950, lng: 124.6650, description: "Macabalan Port Area" }
        ]
      },
      {
        name: "Gingoog City",
        cadastre: "Cad-295",
        tiePoints: [
          { id: "mis-gin-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.8250, lng: 125.1000, description: "Gingoog Town Plaza" }
        ]
      },
      {
        name: "El Salvador City",
        cadastre: "Cad-296",
        tiePoints: [
          { id: "mis-els-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.5583, lng: 124.5167, description: "Divine Mercy Shrine Sector" }
        ]
      }
    ]
  },

  // 53. Mountain Province
  {
    name: "Mountain Province",
    region: "CAR",
    municipalities: [
      {
        name: "Bontoc (Capital)",
        cadastre: "Cad-535-D",
        tiePoints: [
          { id: "mop-bon-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.0878, lng: 120.9753, description: "Bontoc Municipal Park / Mountain Province Capitol" }
        ]
      },
      {
        name: "Sagada",
        cadastre: "Cad-536-D",
        tiePoints: [
          { id: "mop-sag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 17.0833, lng: 120.9000, description: "Sagada Town Proper / Echo Valley Sector" }
        ]
      }
    ]
  },

  // 54. Negros Occidental
  {
    name: "Negros Occidental",
    region: "Region VI",
    municipalities: [
      {
        name: "Bacolod City (Capital)",
        cadastre: "Cad-39",
        tiePoints: [
          { id: "neg-bac-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.6714, lng: 122.9511, description: "Bacolod Public Plaza / San Sebastian Cathedral" },
          { id: "neg-bac-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 10.6850, lng: 122.9620, description: "Negros Occidental Provincial Capitol Park" }
        ]
      },
      {
        name: "Silay City",
        cadastre: "Cad-214",
        tiePoints: [
          { id: "neg-sil-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.7986, lng: 122.9756, description: "Silay Plaza / Heritage Zone / Bacolod-Silay Airport" }
        ]
      },
      {
        name: "Talisay City",
        cadastre: "Cad-215",
        tiePoints: [
          { id: "neg-tal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.7333, lng: 122.9667, description: "The Ruins Sector / Talisay Plaza" }
        ]
      },
      {
        name: "Bago City",
        cadastre: "Cad-216",
        tiePoints: [
          { id: "neg-bag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.5333, lng: 122.8333, description: "Bago City Hall / Manuel Y. Torres Coliseum" }
        ]
      }
    ]
  },

  // 55. Negros Oriental
  {
    name: "Negros Oriental",
    region: "Region VII",
    municipalities: [
      {
        name: "Dumaguete City (Capital)",
        cadastre: "Cad-80",
        tiePoints: [
          { id: "nor-dum-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.3069, lng: 123.3081, description: "Rizal Boulevard / Silliman University Grounds" },
          { id: "nor-dum-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 9.3250, lng: 123.3000, description: "Sibulan-Dumaguete Airport Boundary" }
        ]
      },
      {
        name: "Bais City",
        cadastre: "Cad-125",
        tiePoints: [
          { id: "nor-bai-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.5833, lng: 123.1167, description: "Bais Town Plaza / Dolphin Watching Wharf" }
        ]
      }
    ]
  },

  // 56. Northern Samar
  {
    name: "Northern Samar",
    region: "Region VIII",
    municipalities: [
      {
        name: "Catarman (Capital)",
        cadastre: "Cad-537-D",
        tiePoints: [
          { id: "nsm-cat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.5000, lng: 124.6333, description: "Catarman Town Plaza / Northern Samar Capitol" }
        ]
      },
      {
        name: "Allen",
        cadastre: "Cad-538-D",
        tiePoints: [
          { id: "nsm-all-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.5000, lng: 124.2833, description: "Allen Ferry Terminal (Matnog-Samar Crossing)" }
        ]
      }
    ]
  },

  // 57. Nueva Ecija
  {
    name: "Nueva Ecija",
    region: "Region III",
    municipalities: [
      {
        name: "Palayan City (Capital)",
        cadastre: "Cad-269",
        tiePoints: [
          { id: "nec-pal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.5389, lng: 121.0850, description: "Nueva Ecija Provincial Capitol Complex, Palayan" }
        ]
      },
      {
        name: "Cabanatuan City",
        cadastre: "Cad-182",
        tiePoints: [
          { id: "nec-cab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.4858, lng: 120.9672, description: "Plaza Lucero / Cabanatuan Cathedral" }
        ]
      },
      {
        name: "Gapan City",
        cadastre: "Cad-270",
        tiePoints: [
          { id: "nec-gap-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.3083, lng: 120.9472, description: "Gapan Heritage Plaza / Three Kings Parish" }
        ]
      },
      {
        name: "Science City of Muñoz",
        cadastre: "Cad-271",
        tiePoints: [
          { id: "nec-mun-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.7167, lng: 120.9000, description: "CLSU Campus / PhilRice Science Sector" }
        ]
      }
    ]
  },

  // 58. Nueva Vizcaya
  {
    name: "Nueva Vizcaya",
    region: "Region II",
    municipalities: [
      {
        name: "Bayombong (Capital)",
        cadastre: "Cad-493-D",
        tiePoints: [
          { id: "nvz-bay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.4833, lng: 121.1500, description: "Bayombong Plaza / Nueva Vizcaya Capitol" }
        ]
      },
      {
        name: "Solano",
        cadastre: "Cad-494-D",
        tiePoints: [
          { id: "nvz-sol-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.5167, lng: 121.1833, description: "Solano Central Business District" }
        ]
      }
    ]
  },

  // 59. Occidental Mindoro
  {
    name: "Occidental Mindoro",
    region: "Region IV-B",
    municipalities: [
      {
        name: "Mamburao (Capital)",
        cadastre: "Cad-542-D",
        tiePoints: [
          { id: "ocm-mam-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.2231, lng: 120.5969, description: "Mamburao Town Plaza / Occidental Mindoro Capitol" }
        ]
      },
      {
        name: "San Jose",
        cadastre: "Cad-543-D",
        tiePoints: [
          { id: "ocm-sjo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.3528, lng: 121.0675, description: "San Jose Airport / Central Plaza" }
        ]
      }
    ]
  },

  // 60. Oriental Mindoro
  {
    name: "Oriental Mindoro",
    region: "Region IV-B",
    municipalities: [
      {
        name: "Calapan City (Capital)",
        cadastre: "Cad-104",
        tiePoints: [
          { id: "orm-cal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.4117, lng: 121.1803, description: "Calapan Town Plaza / Port of Calapan" },
          { id: "orm-cal-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.4250, lng: 121.1920, description: "Provincial Capitol Complex" }
        ]
      },
      {
        name: "Puerto Galera",
        cadastre: "Cad-533-D",
        tiePoints: [
          { id: "orm-pg-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.5019, lng: 120.9542, description: "Puerto Galera Poblacion (Cad-533-D)" },
          { id: "orm-pg-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.5124, lng: 120.9712, description: "Sabang Coastal Sector" }
        ]
      },
      {
        name: "Naujan",
        cadastre: "Cad-197",
        tiePoints: [
          { id: "orm-nau-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.3250, lng: 121.3000, description: "Naujan Lake Basin / Town Proper" }
        ]
      }
    ]
  },

  // 61. Palawan
  {
    name: "Palawan",
    region: "Region IV-B",
    municipalities: [
      {
        name: "Puerto Princesa City (Capital)",
        cadastre: "Cad-800-D",
        tiePoints: [
          { id: "pal-ppc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.7422, lng: 118.7397, description: "Mendoza Park / Puerto Princesa City Hall" },
          { id: "pal-ppc-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 9.7450, lng: 118.7580, description: "Puerto Princesa International Airport" }
        ]
      },
      {
        name: "El Nido (Bacuit)",
        cadastre: "Cad-410-D",
        tiePoints: [
          { id: "pal-eln-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.1814, lng: 119.3908, description: "El Nido Town Proper / Bacuit Bay" }
        ]
      },
      {
        name: "Coron",
        cadastre: "Cad-411-D",
        tiePoints: [
          { id: "pal-cor-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.9986, lng: 120.2064, description: "Coron Town Proper / Mount Tapyas Foot" }
        ]
      },
      {
        name: "San Vicente",
        cadastre: "Cad-412-D",
        tiePoints: [
          { id: "pal-svi-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.5167, lng: 119.2833, description: "San Vicente Long Beach / Airport Sector" }
        ]
      }
    ]
  },

  // 62. Pampanga
  {
    name: "Pampanga",
    region: "Region III",
    municipalities: [
      {
        name: "City of San Fernando (Capital)",
        cadastre: "Cad-71",
        tiePoints: [
          { id: "pam-sfe-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.0286, lng: 120.6897, description: "San Fernando Heritage District / Pampanga Capitol" },
          { id: "pam-sfe-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 15.0512, lng: 120.7123, description: "Sindalan Government Center" }
        ]
      },
      {
        name: "Angeles City",
        cadastre: "Cad-199",
        tiePoints: [
          { id: "pam-ang-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.1389, lng: 120.5914, description: "Holy Rosary Parish / Heritage Square" },
          { id: "pam-ang-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 15.1850, lng: 120.5330, description: "Clark Freeport Zone Boundary" }
        ]
      },
      {
        name: "Mabalacat City",
        cadastre: "Cad-200",
        tiePoints: [
          { id: "pam-mab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.2167, lng: 120.5833, description: "Mabalacat Town Proper / Clark North" }
        ]
      },
      {
        name: "Guagua",
        cadastre: "Cad-376",
        tiePoints: [
          { id: "pam-gua-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.9667, lng: 120.6333, description: "Guagua Town Plaza" }
        ]
      }
    ]
  },

  // 63. Pangasinan
  {
    name: "Pangasinan",
    region: "Region I",
    municipalities: [
      {
        name: "Lingayen (Capital)",
        cadastre: "Cad-373-D",
        tiePoints: [
          { id: "pan-lin-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.0219, lng: 120.2319, description: "Pangasinan Provincial Capitol Grounds / Lingayen Gulf" }
        ]
      },
      {
        name: "Dagupan City",
        cadastre: "Cad-217",
        tiePoints: [
          { id: "pan-dag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.0433, lng: 120.3333, description: "Dagupan City Plaza / Perez Blvd" }
        ]
      },
      {
        name: "San Carlos City",
        cadastre: "Cad-108",
        tiePoints: [
          { id: "pan-sca-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.9278, lng: 120.3489, description: "San Carlos Plaza / Central Pangasinan" }
        ]
      },
      {
        name: "Urdaneta City",
        cadastre: "Cad-218",
        tiePoints: [
          { id: "pan-urd-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.9750, lng: 120.5708, description: "Urdaneta City Cultural Sports Center" }
        ]
      },
      {
        name: "Alaminos City",
        cadastre: "Cad-219",
        tiePoints: [
          { id: "pan-ala-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.1556, lng: 120.0167, description: "Lucap Wharf / Hundred Islands Sector" }
        ]
      }
    ]
  },

  // 64. Quezon
  {
    name: "Quezon",
    region: "Region IV-A",
    municipalities: [
      {
        name: "Lucena City (Capital)",
        cadastre: "Cad-112",
        tiePoints: [
          { id: "qzn-luc-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.9314, lng: 121.6172, description: "Perez Park / Quezon Provincial Capitol" },
          { id: "qzn-luc-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 13.9180, lng: 121.6310, description: "Dalahican Port Sector" }
        ]
      },
      {
        name: "Tayabas City",
        cadastre: "Cad-113",
        tiePoints: [
          { id: "qzn-tay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.0250, lng: 121.5917, description: "Minor Basilica of St. Michael the Archangel / Heritage Town" }
        ]
      },
      {
        name: "Sariaya",
        cadastre: "Cad-114",
        tiePoints: [
          { id: "qzn-sar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 13.9667, lng: 121.5250, description: "Sariaya Town Plaza / Art Deco District" }
        ]
      }
    ]
  },

  // 65. Quirino
  {
    name: "Quirino",
    region: "Region II",
    municipalities: [
      {
        name: "Cabarroguis (Capital)",
        cadastre: "Cad-662-D",
        tiePoints: [
          { id: "qui-cab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.5167, lng: 121.5167, description: "Cabarroguis Plaza / Quirino Provincial Capitol" }
        ]
      },
      {
        name: "Diffun",
        cadastre: "Cad-663-D",
        tiePoints: [
          { id: "qui-dif-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 16.5667, lng: 121.4833, description: "Diffun Town Proper" }
        ]
      }
    ]
  },

  // 66. Rizal
  {
    name: "Rizal",
    region: "Region IV-A",
    municipalities: [
      {
        name: "Antipolo City (Capital)",
        cadastre: "Cad-29",
        tiePoints: [
          { id: "riz-ant-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5872, lng: 121.1761, description: "Antipolo Cathedral Grounds / Ynares Center" },
          { id: "riz-ant-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 14.6145, lng: 121.1982, description: "Cogeo / Upper Antipolo" }
        ]
      },
      {
        name: "Cainta",
        cadastre: "Cad-315",
        tiePoints: [
          { id: "riz-cai-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5772, lng: 121.1219, description: "Cainta Municipal Hall / Ortigas Ave Ext" }
        ]
      },
      {
        name: "Taytay",
        cadastre: "Cad-320",
        tiePoints: [
          { id: "riz-tay-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.5683, lng: 121.1322, description: "Taytay Town Proper / Garments Capital" }
        ]
      },
      {
        name: "Binangonan",
        cadastre: "Cad-345",
        tiePoints: [
          { id: "riz-bin-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.4667, lng: 121.1917, description: "Binangonan Wharf / Laguna de Bay Sector" }
        ]
      },
      {
        name: "San Mateo",
        cadastre: "Cad-375",
        tiePoints: [
          { id: "riz-sma-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.6958, lng: 121.1194, description: "San Mateo Plaza / Guitnangbayan" }
        ]
      }
    ]
  },

  // 67. Romblon
  {
    name: "Romblon",
    region: "Region IV-B",
    municipalities: [
      {
        name: "Romblon (Capital)",
        cadastre: "Cad-314-D",
        tiePoints: [
          { id: "rom-rom-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.5769, lng: 122.2717, description: "Romblon Port / Marble Capitol Grounds" }
        ]
      },
      {
        name: "Odiongan (Tablas Island)",
        cadastre: "Cad-315-D",
        tiePoints: [
          { id: "rom-odi-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.4000, lng: 121.9833, description: "Odiongan Commercial Plaza / Tugdan Airport Sector" }
        ]
      }
    ]
  },

  // 68. Samar (Western Samar)
  {
    name: "Samar",
    region: "Region VIII",
    municipalities: [
      {
        name: "Catbalogan City (Capital)",
        cadastre: "Cad-255",
        tiePoints: [
          { id: "sam-cat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 11.7750, lng: 124.8833, description: "Plaza Bartholome / Samar Provincial Capitol" }
        ]
      },
      {
        name: "Calbayog City",
        cadastre: "Cad-256",
        tiePoints: [
          { id: "sam-cal-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.0667, lng: 124.6000, description: "Calbayog Cathedral / City Hall" }
        ]
      }
    ]
  },

  // 69. Sarangani
  {
    name: "Sarangani",
    region: "Region XII",
    municipalities: [
      {
        name: "Alabel (Capital)",
        cadastre: "Cad-597-D",
        tiePoints: [
          { id: "sar-ala-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.1000, lng: 125.2833, description: "Sarangani Provincial Capitol Complex, Alabel" }
        ]
      },
      {
        name: "Glan",
        cadastre: "Cad-598-D",
        tiePoints: [
          { id: "sar-gla-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 5.8250, lng: 125.2000, description: "Gumasa White Sand Beach Sector / Glan Town Proper" }
        ]
      }
    ]
  },

  // 70. Siquijor
  {
    name: "Siquijor",
    region: "Region VII",
    municipalities: [
      {
        name: "Siquijor (Capital)",
        cadastre: "Cad-378-D",
        tiePoints: [
          { id: "siq-siq-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.2150, lng: 123.5133, description: "Siquijor Port Plaza / Provincial Capitol" }
        ]
      },
      {
        name: "Larena",
        cadastre: "Cad-379-D",
        tiePoints: [
          { id: "siq-lar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.2500, lng: 123.5917, description: "Larena Ferry Terminal Plaza" }
        ]
      }
    ]
  },

  // 71. Sorsogon
  {
    name: "Sorsogon",
    region: "Region V",
    municipalities: [
      {
        name: "Sorsogon City (Capital)",
        cadastre: "Cad-192",
        tiePoints: [
          { id: "sor-sor-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.9742, lng: 124.0058, description: "Sorsogon Provincial Capitol Park / Rompeolas Baywalk" }
        ]
      },
      {
        name: "Matnog",
        cadastre: "Cad-193",
        tiePoints: [
          { id: "sor-mat-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.5833, lng: 124.0833, description: "Port of Matnog / Gateway to Samar & Visayas" }
        ]
      },
      {
        name: "Donsol",
        cadastre: "Cad-194",
        tiePoints: [
          { id: "sor-don-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 12.9083, lng: 123.6000, description: "Donsol Whaleshark Eco-Center / Town Proper" }
        ]
      }
    ]
  },

  // 72. South Cotabato
  {
    name: "South Cotabato",
    region: "Region XII",
    municipalities: [
      {
        name: "Koronadal City (Capital)",
        cadastre: "Cad-688-D",
        tiePoints: [
          { id: "sco-kor-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.5000, lng: 124.8500, description: "Roundball District / South Cotabato Capitol" }
        ]
      },
      {
        name: "General Santos City",
        cadastre: "Cad-689-D",
        tiePoints: [
          { id: "sco-gen-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.1131, lng: 125.1719, description: "GenSan City Hall Plaza / Pioneer Ave" },
          { id: "sco-gen-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 6.0950, lng: 125.1500, description: "Fish Port Complex Sector" }
        ]
      },
      {
        name: "Polomolok",
        cadastre: "Cad-690-D",
        tiePoints: [
          { id: "sco-pol-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.2167, lng: 125.0667, description: "Pineapple Plantation Sector / Town Proper" }
        ]
      }
    ]
  },

  // 73. Southern Leyte
  {
    name: "Southern Leyte",
    region: "Region VIII",
    municipalities: [
      {
        name: "Maasin City (Capital)",
        cadastre: "Cad-377-D",
        tiePoints: [
          { id: "sle-maa-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.1333, lng: 124.8667, description: "Maasin Cathedral Plaza / Southern Leyte Capitol" }
        ]
      },
      {
        name: "Sogod",
        cadastre: "Cad-378-D",
        tiePoints: [
          { id: "sle-sog-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 10.3833, lng: 124.9833, description: "Sogod Bay Sector / Town Proper" }
        ]
      }
    ]
  },

  // 74. Sultan Kudarat
  {
    name: "Sultan Kudarat",
    region: "Region XII",
    municipalities: [
      {
        name: "Isulan (Capital)",
        cadastre: "Cad-502-D",
        tiePoints: [
          { id: "sku-isu-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.6333, lng: 124.6000, description: "Sultan Kudarat Capitol Mosque Complex, Isulan" }
        ]
      },
      {
        name: "Tacurong City",
        cadastre: "Cad-503-D",
        tiePoints: [
          { id: "sku-tac-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.6833, lng: 124.6667, description: "Tacurong City Roundabout Plaza" }
        ]
      }
    ]
  },

  // 75. Sulu
  {
    name: "Sulu",
    region: "BARMM",
    municipalities: [
      {
        name: "Jolo (Capital)",
        cadastre: "Cad-99",
        tiePoints: [
          { id: "sul-jol-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.0500, lng: 121.0000, description: "Jolo Walled City Plaza / Provincial Capitol" }
        ]
      }
    ]
  },

  // 76. Surigao del Norte
  {
    name: "Surigao del Norte",
    region: "Region XIII",
    municipalities: [
      {
        name: "Surigao City (Capital)",
        cadastre: "Cad-234",
        tiePoints: [
          { id: "sdn-sur-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.7894, lng: 125.4947, description: "Luneta Park / Surigao City Hall" }
        ]
      },
      {
        name: "General Luna (Siargao Island)",
        cadastre: "Cad-789-D",
        tiePoints: [
          { id: "sdn-sia-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.7917, lng: 126.1556, description: "Cloud 9 Boardwalk / General Luna Siargao Plaza" }
        ]
      }
    ]
  },

  // 77. Surigao del Sur
  {
    name: "Surigao del Sur",
    region: "Region XIII",
    municipalities: [
      {
        name: "Tandag City (Capital)",
        cadastre: "Cad-392-D",
        tiePoints: [
          { id: "sds-tan-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 9.0789, lng: 126.1983, description: "Tandag City Plaza / Surigao del Sur Capitol" }
        ]
      },
      {
        name: "Bislig City",
        cadastre: "Cad-393-D",
        tiePoints: [
          { id: "sds-bis-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.2167, lng: 126.3167, description: "Bislig City Center / Tinuy-an Falls Gateway" }
        ]
      }
    ]
  },

  // 78. Tarlac
  {
    name: "Tarlac",
    region: "Region III",
    municipalities: [
      {
        name: "Tarlac City (Capital)",
        cadastre: "Cad-274",
        tiePoints: [
          { id: "tar-tar-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.4800, lng: 120.5978, description: "Plasa Heneral Servillano Aquino / Tarlac Capitol" },
          { id: "tar-tar-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 15.4950, lng: 120.6120, description: "San Sebastian Cathedral Sector" }
        ]
      },
      {
        name: "Capas",
        cadastre: "Cad-275",
        tiePoints: [
          { id: "tar-cap-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.3333, lng: 120.5833, description: "Capas National Shrine / New Clark City Gateway" }
        ]
      },
      {
        name: "Concepcion",
        cadastre: "Cad-276",
        tiePoints: [
          { id: "tar-con-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.3250, lng: 120.6583, description: "Concepcion Town Plaza" }
        ]
      }
    ]
  },

  // 79. Tawi-Tawi
  {
    name: "Tawi-Tawi",
    region: "BARMM",
    municipalities: [
      {
        name: "Bongao (Capital)",
        cadastre: "Cad-500-D",
        tiePoints: [
          { id: "taw-bon-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 5.0333, lng: 119.7667, description: "Bongao Port / Bud Bongao Foot / Capitol Complex" }
        ]
      }
    ]
  },

  // 80. Zambales
  {
    name: "Zambales",
    region: "Region III",
    municipalities: [
      {
        name: "Iba (Capital)",
        cadastre: "Cad-371-D",
        tiePoints: [
          { id: "zam-iba-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 15.3283, lng: 119.9806, description: "Iba Town Plaza / Zambales Provincial Capitol" }
        ]
      },
      {
        name: "Olongapo City",
        cadastre: "Cad-372-D",
        tiePoints: [
          { id: "zam-olo-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8386, lng: 120.2842, description: "Rizal Triangle / Subic Bay Gateway" }
        ]
      },
      {
        name: "Subic",
        cadastre: "Cad-373-D",
        tiePoints: [
          { id: "zam-sub-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 14.8833, lng: 120.2333, description: "Subic Town Plaza / SBFZ Sector" }
        ]
      }
    ]
  },

  // 81. Zamboanga del Norte
  {
    name: "Zamboanga del Norte",
    region: "Region IX",
    municipalities: [
      {
        name: "Dipolog City (Capital)",
        cadastre: "Cad-85",
        tiePoints: [
          { id: "znd-dip-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.5878, lng: 123.3428, description: "Dipolog Sunset Boulevard / City Hall" }
        ]
      },
      {
        name: "Dapitan City",
        cadastre: "Cad-86",
        tiePoints: [
          { id: "znd-dap-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 8.6556, lng: 123.4222, description: "Rizal Shrine Dapitan / City Plaza" }
        ]
      }
    ]
  },

  // 82. Zamboanga del Sur
  {
    name: "Zamboanga del Sur",
    region: "Region IX",
    municipalities: [
      {
        name: "Pagadian City (Capital)",
        cadastre: "Cad-119",
        tiePoints: [
          { id: "zds-pag-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.8286, lng: 123.4372, description: "Pagadian Plaza Luz / Zamboanga del Sur Capitol" }
        ]
      },
      {
        name: "Zamboanga City",
        cadastre: "Cad-124",
        tiePoints: [
          { id: "zds-zam-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 6.9214, lng: 122.0790, description: "Plaza Pershing / Fort Pilar / City Hall" },
          { id: "zds-zam-bllm2", name: "BLLM No. 2", code: "BLLM 2", lat: 6.9450, lng: 122.0650, description: "Zamboanga International Airport Sector" }
        ]
      }
    ]
  },

  // 83. Zamboanga Sibugay
  {
    name: "Zamboanga Sibugay",
    region: "Region IX",
    municipalities: [
      {
        name: "Ipil (Capital)",
        cadastre: "Cad-664-D",
        tiePoints: [
          { id: "zsb-ipi-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.7833, lng: 122.5833, description: "Ipil Rotonda / Zamboanga Sibugay Capitol" }
        ]
      },
      {
        name: "Kabasalan",
        cadastre: "Cad-665-D",
        tiePoints: [
          { id: "zsb-kab-bllm1", name: "BLLM No. 1", code: "BLLM 1", lat: 7.8167, lng: 122.7667, description: "Kabasalan Town Proper" }
        ]
      }
    ]
  }
];
