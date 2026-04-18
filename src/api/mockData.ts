// @ts-nocheck — reference-only file, types intentionally not updated

// ─────────────────────────────────────────────────────────────────────────────
// MOCK DATA — used when the backend API is not yet deployed.
// Replace individual pieces here once real endpoints go live.
// ─────────────────────────────────────────────────────────────────────────────

export const MOCK_WORLD: World = {
  global_temperature:   1.87,
  global_co2_index:     421,
  sustainability_score: 48.3,
  zones: [
    {
      id:                   'amazon_basin',
      name:                 'Amazon Basin',
      region:               'South America',
      risk_level:           'high',
      sustainability_score: 34.2,
      temperature_delta:    2.4,
      co2_level:            398,
      biodiversity_index:   71.5,
    },
    {
      id:                   'sahara_north_africa',
      name:                 'Sahara & North Africa',
      region:               'Africa',
      risk_level:           'critical',
      sustainability_score: 18.7,
      temperature_delta:    4.1,
      co2_level:            440,
      biodiversity_index:   22.8,
    },
    {
      id:                   'arctic_circle',
      name:                 'Arctic Circle',
      region:               'Arctic',
      risk_level:           'critical',
      sustainability_score: 21.4,
      temperature_delta:    5.6,
      co2_level:            415,
      biodiversity_index:   38.2,
    },
    {
      id:                   'great_barrier_reef',
      name:                 'Great Barrier Reef',
      region:               'Oceania',
      risk_level:           'high',
      sustainability_score: 39.6,
      temperature_delta:    1.9,
      co2_level:            410,
      biodiversity_index:   54.3,
    },
    {
      id:                   'siberian_tundra',
      name:                 'Siberian Tundra',
      region:               'Russia',
      risk_level:           'moderate',
      sustainability_score: 52.1,
      temperature_delta:    3.2,
      co2_level:            405,
      biodiversity_index:   61.0,
    },
    {
      id:                   'central_europe',
      name:                 'Central Europe',
      region:               'Europe',
      risk_level:           'moderate',
      sustainability_score: 61.8,
      temperature_delta:    1.4,
      co2_level:            388,
      biodiversity_index:   58.7,
    },
    {
      id:                   'south_asia_plains',
      name:                 'South Asia Plains',
      region:               'Asia',
      risk_level:           'high',
      sustainability_score: 31.5,
      temperature_delta:    2.8,
      co2_level:            435,
      biodiversity_index:   41.2,
    },
    {
      id:                   'pacific_ocean_zone',
      name:                 'Pacific Ocean Zone',
      region:               'Pacific',
      risk_level:           'low',
      sustainability_score: 74.2,
      temperature_delta:    0.9,
      co2_level:            390,
      biodiversity_index:   82.4,
    },
  ],
}

export const MOCK_ZONES: Record<string, ZoneDetail> = {
  amazon_basin: {
    ...MOCK_WORLD.zones.find(z => z.id === 'amazon_basin')!,
    description: 'The Amazon rainforest — Earth\'s largest tropical ecosystem — faces accelerating deforestation driven by agricultural expansion and illegal logging. Carbon sequestration capacity has declined 18% since 2010.',
    top_drivers: [
      { factor: 'Deforestation Rate',     impact:  0.82, trend: 'up'   },
      { factor: 'Agricultural Expansion', impact:  0.65, trend: 'up'   },
      { factor: 'Rainfall Deficit',       impact:  0.47, trend: 'up'   },
      { factor: 'Carbon Sequestration',   impact: -0.38, trend: 'down' },
    ],
  },
  sahara_north_africa: {
    ...MOCK_WORLD.zones.find(z => z.id === 'sahara_north_africa')!,
    description: 'Extreme heat and desertification are expanding the Sahara southward by an estimated 48 km per year. Water scarcity affects over 300 million people and is projected to worsen through 2050.',
    top_drivers: [
      { factor: 'Desertification Speed',  impact:  0.91, trend: 'up'   },
      { factor: 'Water Scarcity Index',   impact:  0.78, trend: 'up'   },
      { factor: 'Extreme Heat Events',    impact:  0.85, trend: 'up'   },
      { factor: 'Vegetation Cover',       impact: -0.62, trend: 'down' },
    ],
  },
  arctic_circle: {
    ...MOCK_WORLD.zones.find(z => z.id === 'arctic_circle')!,
    description: 'Arctic sea ice is shrinking at 13% per decade. Permafrost thaw is releasing stored methane, creating a dangerous feedback loop. Summer ice-free conditions projected by 2035.',
    top_drivers: [
      { factor: 'Ice Sheet Loss',         impact:  0.94, trend: 'up'   },
      { factor: 'Permafrost Methane',     impact:  0.88, trend: 'up'   },
      { factor: 'Albedo Reduction',       impact:  0.72, trend: 'up'   },
      { factor: 'Marine Biodiversity',    impact: -0.55, trend: 'down' },
    ],
  },
  great_barrier_reef: {
    ...MOCK_WORLD.zones.find(z => z.id === 'great_barrier_reef')!,
    description: 'The world\'s largest coral reef system has experienced six mass bleaching events since 2016. Ocean acidification and thermal stress threaten complete ecosystem collapse without intervention.',
    top_drivers: [
      { factor: 'Ocean Temperature',      impact:  0.78, trend: 'up'   },
      { factor: 'Coral Bleaching Rate',   impact:  0.83, trend: 'up'   },
      { factor: 'Ocean Acidification',    impact:  0.61, trend: 'up'   },
      { factor: 'Marine Species Count',   impact: -0.44, trend: 'down' },
    ],
  },
  siberian_tundra: {
    ...MOCK_WORLD.zones.find(z => z.id === 'siberian_tundra')!,
    description: 'Boreal forests and tundra ecosystems are under pressure from warming temperatures. Wildfire frequency has doubled since 2000, while permafrost stability continues to decline.',
    top_drivers: [
      { factor: 'Wildfire Frequency',     impact:  0.58, trend: 'up'     },
      { factor: 'Permafrost Stability',   impact:  0.44, trend: 'down'   },
      { factor: 'Forest Cover',           impact: -0.22, trend: 'stable' },
      { factor: 'Methane Emissions',      impact:  0.37, trend: 'up'     },
    ],
  },
  central_europe: {
    ...MOCK_WORLD.zones.find(z => z.id === 'central_europe')!,
    description: 'Europe leads in renewable energy transition with 45% of electricity from clean sources. However, urban heat islands and agricultural runoff remain significant challenges.',
    top_drivers: [
      { factor: 'Renewable Energy Share', impact: -0.55, trend: 'down' },
      { factor: 'Urban Heat Island',      impact:  0.32, trend: 'up'   },
      { factor: 'Agricultural Runoff',    impact:  0.28, trend: 'stable'},
      { factor: 'Forest Recovery',        impact: -0.18, trend: 'up'   },
    ],
  },
  south_asia_plains: {
    ...MOCK_WORLD.zones.find(z => z.id === 'south_asia_plains')!,
    description: 'Home to 2 billion people, South Asia faces severe air quality crises, groundwater depletion, and erratic monsoon patterns. Crop yield decline threatens food security.',
    top_drivers: [
      { factor: 'Air Quality Index',      impact:  0.74, trend: 'up'   },
      { factor: 'Groundwater Depletion',  impact:  0.68, trend: 'up'   },
      { factor: 'Monsoon Irregularity',   impact:  0.52, trend: 'up'   },
      { factor: 'Crop Yield Index',       impact: -0.45, trend: 'down' },
    ],
  },
  pacific_ocean_zone: {
    ...MOCK_WORLD.zones.find(z => z.id === 'pacific_ocean_zone')!,
    description: 'The Pacific remains the most biodiverse ocean zone. While largely stable, plastic pollution and thermal layering disruptions pose growing threats to deep-sea ecosystems.',
    top_drivers: [
      { factor: 'Plastic Pollution',      impact:  0.38, trend: 'up'     },
      { factor: 'Thermal Stratification', impact:  0.24, trend: 'up'     },
      { factor: 'Marine Biodiversity',    impact: -0.15, trend: 'stable' },
      { factor: 'Phytoplankton Density',  impact: -0.20, trend: 'down'   },
    ],
  },
}

export const MOCK_ACTIONS: SimulationAction[] = [
  { id: 'reforestation',       name: 'Mass Reforestation',         description: 'Deploy drone-seeding and ground crews to restore native tree cover across degraded land.',                   category: 'ecosystem'  },
  { id: 'renewable_energy',    name: 'Renewable Energy Grid',      description: 'Accelerate transition to solar, wind, and hydro power, displacing fossil fuel generation.',               category: 'energy'     },
  { id: 'ocean_cooling',       name: 'Ocean Thermal Management',   description: 'Deploy reflective surface films and upwelling pumps to reduce sea surface temperatures.',                  category: 'ocean'      },
  { id: 'carbon_capture',      name: 'Direct Carbon Capture',      description: 'Install atmospheric CO₂ scrubbing arrays powered by renewable energy.',                                   category: 'atmosphere' },
  { id: 'rewilding',           name: 'Ecosystem Rewilding',        description: 'Reintroduce keystone species to restore trophic cascades and natural balance.',                           category: 'ecosystem'  },
  { id: 'water_management',    name: 'Water Conservation Systems', description: 'Build desalination plants, rainwater harvesting networks, and groundwater recharge systems.',             category: 'water'      },
  { id: 'soil_restoration',    name: 'Soil Carbon Sequestration',  description: 'Implement regenerative agriculture and biochar application to rebuild topsoil carbon sinks.',            category: 'land'       },
  { id: 'ice_preservation',    name: 'Arctic Ice Preservation',    description: 'Deploy reflective microbeads and insulating sheets over critical sea ice to slow melt rates.',           category: 'climate'    },
]

export const MOCK_APPLY_RESULT: ApplyResult = {
  zone_id:              'amazon_basin',
  action_applied:       'reforestation',
  delta_temperature:    -0.34,
  delta_co2:            -18.5,
  delta_biodiversity:    12.4,
  delta_sustainability:   9.7,
  new_risk_level:       'moderate',
  narrative:            'Reforestation efforts have begun restoring carbon sink capacity in the Amazon Basin. Early biodiversity indicators show returning species, and regional rainfall patterns are stabilising. Continued intervention at this scale is projected to reduce deforestation-driven emissions by 31% over the next decade.',
}
