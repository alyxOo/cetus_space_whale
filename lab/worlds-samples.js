// one palette per recipe, to try them out
export const SAMPLES = {
  ocean: { seed: 1, ink: ['#1f7a80', '#050c40', '#b4305a', '#a97052', '#6d5363', '#e4e3ee'], air: { colour: '#7fd8ff' } },
  storms: { seed: 3, ink: ['#062c68', '#1f6ca8', '#4ebacb', '#d3ecf4', '#ee7bac', '#eef0fb'], air: { colour: '#58c8ff', height: 0.012 } },
  bands: {
    seed: 4,
    ink: ['#743c7d', '#dc6c7b', '#ee a86f'.replace(' ', ''), '#f8e2c5', '#f17a59', '#fdd9be'],
    air: { colour: '#ffb0a0', height: 0.012 },
  },
  ember: { seed: 5, ink: ['#1c1016', '#4a2030', '#8a4038', '#c08070', '#ff4a10', '#ffd060'], air: { colour: '#ff7a40', height: 0.012 } },
  ice: { seed: 6, ink: ['#7b87b0', '#dfe4f5', '#b4617c', '#ff59b0', '#59dfff', '#6079ad'], air: null },
  lava: {
    seed: 7,
    ink: ['#1c181d', '#3a2f36', '#6a5560', '#ff3a08', '#ff8a1c', '#ffd860'],
    air: { colour: '#ff8a5a', height: 0.012, thick: 0.6 },
  },
  craters: { seed: 8, ink: ['#4a4650', '#8d8088', '#a89a9c', '#c9b9b2', '#f3ece6', '#000000'], air: null },
  dunes: { seed: 9, ink: ['#d98a4a', '#eab070', '#a04a36', '#cf7a4c', '#e8c9a8', '#40d0ff'], air: { colour: '#ffb888', height: 0.014 } },
  crystal: {
    seed: 10,
    ink: ['#3a2a70', '#6a4ab0', '#40c0d0', '#ff50c0', '#50e0ff', '#f0f0ff'],
    air: { colour: '#b090ff', height: 0.01, thick: 0.4 },
  },
  eyeball: { seed: 11, ink: ['#2a90a0', '#04123c', '#9fb4d0', '#e8f0fa', '#50a0b8', '#40e0ff'], air: { colour: '#80c0ff' } },
  forest: { seed: 12, ink: ['#207088', '#06183a', '#a02a5c', '#e0608a', '#8a7080', '#50ffd0'], air: { colour: '#ff9ac8' } },
  reef: { seed: 14, ink: ['#28c0b8', '#082a6c', '#8af0e0', '#3a9a6a', '#ff7a9a', '#ffb070'], air: { colour: '#80e0ff' } },
  opal: {
    seed: 15,
    ink: ['#0a0a14', '#1c1830', '#402a60', '#ff60a0', '#40d0ff', '#ffc060'],
    air: { colour: '#a0a0ff', height: 0.01, thick: 0.4 },
  },
  city: {
    seed: 2,
    ink: ['#14151d', '#3c3d4e', '#ffa952', '#ff598c', '#5acaff', '#ffcd93'],
    air: { colour: '#ff9a70', height: 0.012, thick: 0.45 },
  },
  haze: {
    seed: 13,
    ink: ['#2a1a14', '#0a0808', '#8a5a2a', '#c89048', '#e0c088', '#ffd080'],
    air: { colour: '#ffa850', height: 0.03, thick: 2.4 },
    clouds: { colour: '#e0a468' },
  },
  salt: {
    seed: 16,
    ink: ['#ff3f80', '#1fc4b8', '#ffb52e', '#7a5cf0', '#e8d8e0', '#a0605c'],
    air: { colour: '#ffc8d8', height: 0.014, thick: 0.6 },
  },
  heart: {
    seed: 64,
    ink: ['#6c4430', '#b89478', '#f0e4d4', '#3c241c', '#d8bca0', '#000000'],
    air: { colour: '#90b8ff', height: 0.03, thick: 0.14 },
    light: [2.05, 1.95, 1.8],
  },
};
