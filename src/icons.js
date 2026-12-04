/* Cohesive Storybook hand-inked SVG icon set for Mosslight HUD, dock, and shop. */

const INK = '#4b443b';

function uiSvg(body, { size = 15, className = '', extraAttrs = '' } = {}) {
  const cls = className ? ` class="${className}"` : '';
  const attrs = extraAttrs ? ` ${extraAttrs}` : '';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${attrs}>${body}</svg>`;
}

function itemSvg(body) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

const UI_BODIES = {
  coin: '<circle cx="12" cy="12" r="9" fill="#f3d277" stroke="#b68122"/><circle cx="12" cy="12" r="5.5" stroke="#b68122" stroke-width="1.4"/><path d="M12 8.8v6.4M9.5 11.4L12 8.8l2.5 2.6" stroke="#9e6b14" stroke-width="1.5"/>',
  rotleft: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  rotright: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/>',
  resetcam: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  almanac: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M9 7h7M9 11h5"/>',
  photo: '<path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="3.5"/>',
  studio: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M19 16l.8 2 .2.2 2 .8-2 .8-.2.2-.8 2-.8-2-.2-.2-2-.8 2-.8.2-.2.8-2z"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  music_off: '<path d="M9 18V6l11-2v9"/><circle cx="6.5" cy="18" r="2.5"/><path d="M3 3l18 18"/>',
  sound: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  sound_off: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M21 9.5l-5 5M16 9.5l5 5"/>',
  interact: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 11V6a1.5 1.5 0 0 1 3 0v6"/><path d="M17 11.5V8.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2.5a5.5 5.5 0 0 1-4.8-2.8l-2.3-4.1a1.5 1.5 0 0 1 2.4-1.7L8 13.5"/>',
  brush: '<path d="M18.5 3.5a2.1 2.1 0 0 1 3 3L12 16l-4 1 1-4 9.5-9.5z"/><path d="M6.5 16.5c-1.8 0-3 1.4-3 3 0 .8-.7 1.5-1.5 1.5 1.4 1.2 3.8 1.5 5.6.3 1.1-.8 1.6-2.3.9-3.6-.4-.7-1.1-1.2-2-1.2z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 1 1 0 10h-2"/>',
  shop: '<path d="M4 10l1.5-5h13L20 10"/><path d="M4 10a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-5h4v5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  tab_farm: '<path d="M12 20V9"/><path d="M12 13c-4 0-6-3-6-6 3.5 0 6 2 6 6z"/><path d="M12 11c4 0 6-3 6-6-3.5 0-6 2-6 6z"/>',
  tab_roads: '<path d="M8 20L10 4M16 20L14 4"/><path d="M12 7v2M12 12v2M12 17v2"/>',
  tab_decor: '<path d="M12 21v-5"/><path d="M12 4c-3.8 0-6.5 2.7-6.5 6.2 0 3.2 2.7 5.5 6.5 5.5s6.5-2.3 6.5-5.5C18.5 6.7 15.8 4 12 4z"/>',
  tab_town: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  tab_terrain: '<path d="M3 18l5.5-8 4.2 5 3.3-4.2L21 18H3z"/>',
};

const ITEM_BODIES = {
  /* Farm seeds */
  'seed:carrot': '<path d="M10.5 7.5c2-2.2 5.5-2 6 1.5.5 3.5-5.5 10.5-9.5 11.5-.8.2-1.5-.5-1.3-1.3 1-4 2.8-9.5 4.8-11.7z" fill="#e8944a"/><path d="M14 5.5c.8-1.8 2.5-2.5 4-2M15.5 7.5c1.8-.3 3.2.5 4 1.8" stroke="#5f9446"/><path d="M10.2 12.2l2.3 1.4M8.5 15.5l1.8 1.1" stroke="#c36522" stroke-width="1.3"/>',
  'seed:wheat': '<path d="M12 21V6" stroke="#8a7442"/><ellipse cx="9.2" cy="9.5" rx="2.1" ry="1.3" transform="rotate(-35 9.2 9.5)" fill="#e3c56d"/><ellipse cx="14.8" cy="9.5" rx="2.1" ry="1.3" transform="rotate(35 14.8 9.5)" fill="#e3c56d"/><ellipse cx="9.2" cy="13.5" rx="2.1" ry="1.3" transform="rotate(-35 9.2 13.5)" fill="#e3c56d"/><ellipse cx="14.8" cy="13.5" rx="2.1" ry="1.3" transform="rotate(35 14.8 13.5)" fill="#e3c56d"/><ellipse cx="12" cy="5.8" rx="1.6" ry="2.3" fill="#ebd17b"/>',
  'seed:berry': '<path d="M8.5 10c1.5-2.5 5.5-2.5 7 0" stroke="#5f9446"/><circle cx="9" cy="14" r="3.4" fill="#d95f6c"/><circle cx="15" cy="14" r="3.4" fill="#d95f6c"/><circle cx="12" cy="17.2" r="3.4" fill="#c94b58"/><path d="M12 8.5V5.5M12 5.5l2.5-1.2" stroke="#5f9446"/>',
  'seed:pumpkin': '<path d="M12 7c0-2 1-3 2.5-3.2" stroke="#5f9446"/><ellipse cx="12" cy="14" rx="7.5" ry="5.8" fill="#ea933d"/><ellipse cx="12" cy="14" rx="3.4" ry="5.8" fill="#f3a652"/><path d="M12 8.2v11.6" stroke="#c96e20" stroke-width="1.3"/>',
  'seed:sun': '<path d="M12 15.5V21" stroke="#5f9446"/><path d="M12 18.5c-2.5 0-3.8-1.5-3.8-2.8 1.8 0 3.3.9 3.8 2.8z" fill="#77a757"/><circle cx="12" cy="9.8" r="6" fill="#f2ca52"/><circle cx="12" cy="9.8" r="2.8" fill="#825632"/>',

  /* Farm & terrain tools */
  'tool:compost': '<path d="M4 18.5c1.5-4 4.5-6 8-6s6.5 2 8 6H4z" fill="#9a724d"/><path d="M12 12.5V8"/><path d="M12 9.5c-2.2 0-3.4-1.5-3.4-3.2 2 0 3.4 1.2 3.4 3.2z" fill="#7cad5b"/><path d="M12 8.5c2.2 0 3.4-1.5 3.4-3.2-2 0-3.4 1.2-3.4 3.2z" fill="#93c16e"/>',
  'tool:feed': '<path d="M4 14h16l-1.5 5.5h-13L4 14z" fill="#c99562"/><path d="M6 14c1.2-2.6 3.5-3.8 6-3.8s4.8 1.2 6 3.8" fill="#e9c15f"/><circle cx="9.5" cy="7.2" r="1.1" fill="#e9c15f"/><circle cx="13" cy="6.2" r="1.1" fill="#e9c15f"/><circle cx="15.5" cy="8.2" r="1.1" fill="#e9c15f"/>',
  'tool:raise': '<path d="M4 19h16v-3.5H4V19z" fill="#cbb692"/><path d="M7.5 15.5h9v-3h-9v3z" fill="#a9c67f"/><path d="M12 4.5v5.8M9.2 7.2L12 4.5l2.8 2.7"/>',
  'tool:lower': '<path d="M4 19h16v-3.5H4V19z" fill="#cbb692"/><path d="M7 15.5h10v-2.2H7v2.2z" fill="#98b4cb"/><path d="M12 10.5V4.5M9.2 7.8L12 10.5l2.8-2.7"/>',
  'tool:level': '<path d="M4 16.5h16V13H4v3.5z" fill="#b4cc89"/><path d="M4 19.5h16v-3H4v3z" fill="#cbb692"/><path d="M7 8.5h10M9 6.5l-2 2 2 2M15 6.5l2 2-2 2"/>',
  'tool:grass': '<rect x="4" y="15" width="16" height="4.5" rx="1.5" fill="#9fc274"/><path d="M7.5 15c-.5-2.6-1.5-4.3-2.5-5.3M11.5 15c.2-3.4.8-5.6 1.5-7M15.5 15c.6-2.5 1.5-4.1 2.6-5" stroke="#5e8c45"/>',
  'tool:clear': '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="#f3ddd8"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#a64b3c" stroke-width="2"/>',
  'tool:extend': '<rect x="3.5" y="13.5" width="17" height="6.5" rx="2" fill="#89bccb"/><path d="M6.5 13.5V9.5h11v4h-11z" fill="#b8d089"/><path d="M12 4.2v4.6M9.7 6.5h4.6" stroke-width="2"/>',
  'tool:carve': '<rect x="3.5" y="12.5" width="17" height="7" rx="2" fill="#7ab2c4"/><path d="M3.5 12.5V8h7v4.5h-7z" fill="#cbb58e"/><path d="M13 15.8c1-.8 2-.8 3 0s2 .8 3 0" stroke="#eff9fc" stroke-width="1.4"/>',

  /* Roads */
  'decor:path': '<ellipse cx="8.5" cy="16" rx="3.3" ry="2.2" fill="#ddd0b6"/><ellipse cx="15.2" cy="12" rx="3.1" ry="2.1" fill="#d3c3a6"/><ellipse cx="9.5" cy="7.5" rx="2.8" ry="1.9" fill="#e2d6be"/>',
  'decor:road_cobble': '<rect x="4.5" y="5" width="15" height="14" rx="2.5" fill="#c6bfb2"/><path d="M5 10h14M5 14.5h14M10 5v5M14.5 10v4.5M9.5 14.5V19" stroke="#756b5e" stroke-width="1.3"/>',
  'decor:road_dirt': '<path d="M6 19.5c1-5 2-10 3.5-15h5c1.5 5 2.5 10 3.5 15H6z" fill="#c79e72"/><path d="M9.5 9.5h1.2M13.5 14.5h1.2M10.5 16.8h1" stroke="#8b6540" stroke-width="1.6"/>',
  'decor:road_boardwalk': '<rect x="4.5" y="5.5" width="15" height="13" rx="1.8" fill="#c99b6b"/><path d="M5 9.5h14M5 13.5h14M8.5 5.5v13M15.5 5.5v13" stroke="#7c5533" stroke-width="1.3"/>',
  'decor:road_brick': '<rect x="4.5" y="5.5" width="15" height="13" rx="2" fill="#cb7b64"/><path d="M5 9.8h14M5 14.2h14M10 5.5v4.3M14.5 9.8v4.4M10 14.2v4.3" stroke="#f2dfd2" stroke-width="1.2"/>',

  /* Decor */
  'decor:flowerbed': '<rect x="4" y="14.5" width="16" height="4.5" rx="1.5" fill="#b48a62"/><circle cx="8" cy="11" r="2.6" fill="#eb9fb3"/><circle cx="12" cy="8.5" r="2.7" fill="#f3cf68"/><circle cx="16" cy="11" r="2.6" fill="#b7bce8"/><path d="M8 13.6V15M12 11.2V15M16 13.6V15" stroke="#5f9446"/>',
  'decor:tree': '<path d="M12 15v5" stroke="#7c5636" stroke-width="2.2"/><circle cx="12" cy="9.5" r="5.5" fill="#89b567"/><circle cx="9" cy="10.8" r="3.4" fill="#9bc577"/><circle cx="14.2" cy="8" r="1.2" fill="#e47b6c"/>',
  'decor:pine': '<path d="M12 17.5V20.5" stroke="#7c5636" stroke-width="2.2"/><path d="M12 3.8l5.2 6.2H6.8L12 3.8z" fill="#6d9964"/><path d="M12 8.2l6.2 7.8H5.8L12 8.2z" fill="#598653"/>',
  'decor:palm': '<path d="M11 20.5c.2-4.2 1-7.8 2-11" stroke="#8a653f" stroke-width="2.2"/><path d="M13 9.5c-3.5-2-6.5-1.2-8.2 1M13 9.5c-2-3.2-4.8-4.2-7.2-3.5M13 9.5c3.2-2.2 6.2-1.5 8 .8M13 9.5c2.2-3 4.8-3.8 7-2.8" stroke="#6aa04e" stroke-width="1.9"/>',
  'decor:hedge': '<rect x="4" y="9" width="16" height="9.5" rx="4.2" fill="#6f9e58"/><path d="M8 12.2c1-.8 2-.8 3 0M13.5 14c1-.7 1.8-.7 2.6 0" stroke="#4f783b" stroke-width="1.4"/>',
  'decor:fence_wood': '<path d="M6.5 6.5L8 4.5l1.5 2v13h-3v-13zM14.5 6.5L16 4.5l1.5 2v13h-3v-13z" fill="#d3a877"/><path d="M4 10.5h16M4 15h16" stroke="#996d41" stroke-width="2.1"/>',
  'decor:lantern': '<path d="M12 8.5V20.5M9 20.5h6" stroke="#5b544c" stroke-width="2"/><path d="M9.5 8.5h5l-.8-3.8h-3.4l-.8 3.8z" fill="#f7da78"/><path d="M8.5 4.7h7" stroke="#5b544c"/>',
  'decor:campfire': '<path d="M6 19l12-3.5M6 15.5L18 19" stroke="#835b38" stroke-width="2.1"/><path d="M12 4.5c2.8 3.2 4.2 5.4 4.2 7.7a4.2 4.2 0 1 1-8.4 0c0-2.3 1.4-4.5 4.2-7.7z" fill="#ef8e4b"/><path d="M12 8.5c1.3 1.5 2 2.7 2 3.8a2 2 0 1 1-4 0c0-1.1.7-2.3 2-3.8z" fill="#f8d86b"/>',
  'decor:bench': '<rect x="5" y="8" width="14" height="4.5" rx="1" fill="#ce9e6d"/><rect x="4.5" y="13.5" width="15" height="2.6" rx="1" fill="#bc8b5b"/><path d="M7 16.1v3.4M17 16.1v3.4M7 12.5v1M17 12.5v1"/>',
  'decor:picnic': '<path d="M4.5 18.5L7.5 12h9l3 6.5h-15z" fill="#e98c7c"/><path d="M8 12l-1.5 6.5M12 12v6.5M16 12l1.5 6.5M5.8 15.2h12.4" stroke="#fbf4e6" stroke-width="1.2"/><circle cx="12" cy="9" r="2" fill="#f1cc63"/>',
  'decor:gazebo': '<path d="M6 19.5v-8.5a6 6 0 0 1 12 0v8.5" stroke="#8e653f" stroke-width="2.2"/><path d="M5 11.5c1.5-4.5 4.2-6.5 7-6.5s5.5 2 7 6.5" stroke="#6d9d57" stroke-width="2"/><circle cx="7.5" cy="8.5" r="1.5" fill="#eb9fb3"/><circle cx="16.5" cy="8.5" r="1.5" fill="#eb9fb3"/>',
  'decor:statue': '<path d="M7.5 19.5h9l-1-3h-7l-1 3z" fill="#cbc5b8"/><path d="M9.5 16.5V11h5v5.5h-5z" fill="#dbd6cb"/><circle cx="12" cy="7.5" r="2.8" fill="#e4e0d6"/>',
  'decor:well_decor': '<path d="M6 12.5L12 6l6 6.5" fill="#c9795d"/><path d="M7.5 12.5v7M16.5 12.5v7" stroke="#855e3c"/><rect x="7" y="14.5" width="10" height="5" rx="1" fill="#a8afb2"/>',
  'decor:boulder': '<path d="M4.5 18l3-7.5 5-2 4.5 3 2.5 6.5H4.5z" fill="#a9aaa2"/><path d="M12.5 18l2-4.5 3.5.5 1.5 4h-7z" fill="#8f9189"/>',
  'decor:signpost': '<path d="M12 5v15" stroke="#855e3c" stroke-width="2.2"/><path d="M6 7.5h10.5l2 2-2 2H6v-4z" fill="#d7ad78"/><path d="M7.5 13h7.5v3H7.5z" fill="#c79b65"/>',
  'decor:haystack': '<path d="M5 18.5c0-4.8 3-8.5 7-8.5s7 3.7 7 8.5H5z" fill="#e7c364"/><path d="M7.5 14.5c2.8-.8 6.2-.8 9 0M8.5 17h7" stroke="#b99036" stroke-width="1.3"/>',
  'decor:brook': '<rect x="4" y="4.5" width="16" height="15" rx="3" fill="#81b9c9"/><path d="M6.5 9.5c1.8-1.3 3.6-1.3 5.5 0s3.7 1.3 5.5 0M6.5 14.5c1.8-1.3 3.6-1.3 5.5 0s3.7 1.3 5.5 0" stroke="#edf8fb" stroke-width="1.6"/>',

  /* Town buildings */
  'town:cottage': '<path d="M4 11.5L12 5l8 6.5H4z" fill="#d88464"/><rect x="6" y="11.5" width="12" height="8" fill="#f5ead4"/><rect x="10.2" y="14" width="3.6" height="5.5" fill="#9c6c47"/>',
  'town:block': '<rect x="6.5" y="4.5" width="11" height="15" rx="1" fill="#e59d7e"/><path d="M6 4.5h12" stroke-width="2.2"/><rect x="8.8" y="7" width="2.4" height="2.4" fill="#f7eed3"/><rect x="12.8" y="7" width="2.4" height="2.4" fill="#f7eed3"/><rect x="8.8" y="11" width="2.4" height="2.4" fill="#f7eed3"/><rect x="12.8" y="11" width="2.4" height="2.4" fill="#f7eed3"/><rect x="10.5" y="15" width="3" height="4.5" fill="#8f6343"/>',
  'town:stall': '<path d="M4.5 10.5l1.5-5h12l1.5 5H4.5z" fill="#eaad4f"/><path d="M6.5 10.5v8.5M17.5 10.5v8.5M5.5 15h13" stroke="#8c623d"/><rect x="7.5" y="15" width="9" height="4" fill="#d7ae78"/>',
  'town:fountain': '<ellipse cx="12" cy="17" rx="7.5" ry="2.8" fill="#96bcc7"/><path d="M12 15.5V9.5" stroke="#5f8f9e" stroke-width="2"/><path d="M8.5 11.5c1.2-2.2 2.5-2.8 3.5-2 1-.8 2.3-.2 3.5 2" stroke="#6aa4b5"/>',
  'town:playground': '<path d="M5 19L8.5 6.5h7L19 19" stroke="#9b6c43"/><path d="M8.5 6.5h7" stroke="#9b6c43" stroke-width="2"/><path d="M10.5 6.5V14M13.5 6.5V14" stroke="#7a7064" stroke-width="1.3"/><rect x="9.5" y="14" width="5" height="2" rx="0.8" fill="#e7a14e"/>',
  'town:cafe': '<path d="M6 11h10v5.5a3.5 3.5 0 0 1-3.5 3.5H9.5A3.5 3.5 0 0 1 6 16.5V11z" fill="#e7cfa8"/><path d="M16 12h2a2 2 0 0 1 0 4h-2"/><path d="M9 8c0-1.5 1-2.2 1-3.5M13 8c0-1.5 1-2.2 1-3.5" stroke="#9d8366" stroke-width="1.5"/>',
  'town:shop': '<path d="M4.5 10.5L6 6h12l1.5 4.5H4.5z" fill="#88a676"/><rect x="5.5" y="10.5" width="13" height="9" fill="#f3e8d2"/><rect x="7.5" y="12.5" width="4.5" height="4" fill="#bfd7db"/><rect x="13.5" y="13" width="3" height="6.5" fill="#996b45"/>',
  'town:seedstore': '<path d="M6.5 10a5.5 5.5 0 0 1 11 0v9.5h-11V10z" fill="#cfa96b"/><path d="M6.5 11h11M12 11v8.5" stroke="#8e693a" stroke-width="1.3"/><circle cx="12" cy="7.5" r="1.5" fill="#f3e8c8"/>',
  'town:feeder': '<path d="M4.5 11.5L12 5.5l7.5 6H4.5z" fill="#bc8a58"/><rect x="6" y="11.5" width="12" height="8" fill="#ebdcb8"/><rect x="8.5" y="14" width="7" height="4" rx="1" fill="#e5bd5d"/>',
  'town:firehouse': '<path d="M5 10.5L12 5l7 5.5H5z" fill="#cf5d4d"/><rect x="6" y="10.5" width="12" height="9" fill="#f5e6d3"/><path d="M9 19.5v-5a3 3 0 0 1 6 0v5" fill="#cf5d4d"/><circle cx="12" cy="7.8" r="1.2" fill="#f4d26b"/>',
  'town:inn': '<path d="M4 11L12 4.5 20 11H4z" fill="#b86b56"/><rect x="5.5" y="11" width="13" height="8.5" fill="#f2e4c9"/><path d="M5.5 14.5h13M12 11v8.5" stroke="#845c3c" stroke-width="1.3"/><rect x="10.2" y="15" width="3.6" height="4.5" fill="#8f6342"/>',
  'town:harbor': '<path d="M12 5v12M8 9h8" stroke="#537c94" stroke-width="2"/><path d="M6.5 13.5a5.5 5.5 0 0 0 11 0" stroke="#537c94" stroke-width="2"/><circle cx="12" cy="5.5" r="1.8" fill="#8ec0d4"/>',
  'town:chapel': '<path d="M12 3.8v3.2M10.5 5.3h3"/><path d="M7.5 11.5L12 6.8l4.5 4.7H7.5z" fill="#b7aa97"/><rect x="7.5" y="11.5" width="9" height="8" fill="#ede4d3"/><path d="M10.5 19.5v-4a1.5 1.5 0 0 1 3 0v4" fill="#8f6948"/>',
  'town:church': '<path d="M12 3v3.5M10.4 4.6h3.2"/><path d="M8.5 10.5L12 6.2l3.5 4.3H8.5z" fill="#c77d64"/><rect x="6" y="10.5" width="12" height="9" fill="#f2eadb"/><path d="M10 19.5v-4.2a2 2 0 0 1 4 0v4.2" fill="#8f6745"/>',
  'town:tower': '<path d="M8.5 9.5L12 4l3.5 5.5h-7z" fill="#b9775e"/><rect x="8.5" y="9.5" width="7" height="10" fill="#d9cfc0"/><circle cx="12" cy="13" r="2.1" fill="#fbf2d8"/><path d="M12 12v1l.8.6" stroke-width="1.3"/>',
  'town:townhall': '<path d="M4.5 10L12 5l7.5 5H4.5z" fill="#c97d63"/><rect x="5.5" y="10" width="13" height="9.5" fill="#f4e9d6"/><path d="M8.5 10v9.5M12 10v9.5M15.5 10v9.5" stroke="#8f6f52" stroke-width="1.4"/>',
  'town:port': '<path d="M5 14.5h14l-1.8 4H6.8L5 14.5z" fill="#6b91a8"/><path d="M12 4.5v10M12 5.5l5 3.5-5 2.5" fill="#f6ead2"/><path d="M4 19.8c2-.9 4-.9 6 0s4 .9 6 0 4-.9 6 0" stroke="#58859d" stroke-width="1.4"/>',

  /* Farm shop buildings */
  'farm:barn': '<path d="M4 12L7.5 6.5 12 4.5l4.5 2L20 12H4z" fill="#cf795d"/><rect x="5.5" y="12" width="13" height="7.5" fill="#d78769"/><rect x="9.2" y="13.5" width="5.6" height="6" fill="#f3e6d0"/><path d="M9.2 13.5l5.6 6M14.8 13.5l-5.6 6" stroke-width="1.2"/>',
  'farm:coop': '<path d="M5 12l7-5.5 7 5.5H5z" fill="#bf8f63"/><rect x="6.5" y="12" width="11" height="7.5" fill="#e6cfa8"/><circle cx="12" cy="15.5" r="2.2" fill="#f7eed8"/>',
  'farm:apiary': '<path d="M7.5 10a4.5 4.5 0 0 1 9 0v7.5a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V10z" fill="#eac357"/><path d="M7.5 11.5h9M7.5 15h9" stroke="#a67c22" stroke-width="1.4"/><circle cx="12" cy="13.2" r="1.1" fill="#5e4933"/>',
  'farm:mill': '<path d="M9 19.5l1.2-11h3.6l1.2 11H9z" fill="#e6d6bc"/><path d="M6 5l12 12M18 5L6 17" stroke="#8f6843" stroke-width="2"/>',
  'farm:dairy': '<path d="M4.5 11.5L12 5.5l7.5 6H4.5z" fill="#c97d63"/><rect x="6" y="11.5" width="12" height="8" fill="#f2ece1"/><circle cx="10" cy="15" r="1.4" fill="#6b5c4d"/><circle cx="14.5" cy="16.2" r="1.2" fill="#6b5c4d"/>',
  'farm:boathouse': '<path d="M4.5 11.5L12 6l7.5 5.5H4.5z" fill="#7ea4b5"/><rect x="6" y="11.5" width="12" height="6.5" fill="#d9ccb4"/><path d="M4 19.5c2-.8 4-.8 6 0s4 .8 6 0 4-.8 6 0" stroke="#5b889c" stroke-width="1.5"/>',
  'farm:bakery': '<path d="M5 11l7-5 7 5H5z" fill="#e0b072"/><rect x="6" y="11" width="12" height="8.5" fill="#f4e6ce"/><path d="M9 19.5v-4.2a3 3 0 0 1 6 0v4.2" fill="#c77c57"/>',
  'farm:orchard': '<path d="M5.5 12L12 6.5l6.5 5.5H5.5z" fill="#b4634e"/><rect x="7" y="12" width="10" height="7.5" fill="#e6cfa9"/><circle cx="12" cy="15.5" r="2.3" fill="#d96754"/>',
  'farm:greenhouse': '<path d="M5 11.5l7-5.5 7 5.5v8H5v-8z" fill="#b5ddd5"/><path d="M12 6v13.5M5 11.5h14M8.5 8.8v10.7M15.5 8.8v10.7" stroke="#5d897e" stroke-width="1.3"/>',
  'farm:belltower': '<path d="M12 4.5c2.8 0 4.5 2 4.5 5v4.5l1.5 2H6l1.5-2V9.5c0-3 1.7-5 4.5-5z" fill="#e3af4d"/><circle cx="12" cy="18" r="1.6" fill="#8f6731"/>',
};

const BG_MAP = {
  'seed:carrot': '#fcead7',
  'seed:wheat': '#faf1d5',
  'seed:berry': '#fbe0e3',
  'seed:pumpkin': '#fce8d4',
  'seed:sun': '#fbf2d1',
  'tool:compost': '#ede3d6',
  'tool:feed': '#fbf0d3',
  'tool:raise': '#e6efdb',
  'tool:lower': '#e1edf3',
  'tool:level': '#eaf1de',
  'tool:grass': '#e4f0d8',
  'tool:clear': '#f8e2de',
  'tool:extend': '#e0eef4',
  'tool:carve': '#deedf3',
  'decor:path': '#efe8da',
  'decor:road_cobble': '#e7e4dd',
  'decor:road_dirt': '#efe2d3',
  'decor:road_boardwalk': '#f1e3d3',
  'decor:road_brick': '#f5e0da',
  'decor:flowerbed': '#fbe4ec',
  'decor:tree': '#e4efd9',
  'decor:pine': '#ddeadd',
  'decor:palm': '#e3efd8',
  'decor:hedge': '#e0ecd7',
  'decor:fence_wood': '#f1e5d6',
  'decor:lantern': '#fbf2d4',
  'decor:campfire': '#fbe5d5',
  'decor:bench': '#f1e4d4',
  'decor:picnic': '#fae3df',
  'decor:gazebo': '#e9f0e2',
  'decor:statue': '#eae7df',
  'decor:well_decor': '#e5eaec',
  'decor:boulder': '#e6e7e2',
  'decor:signpost': '#f1e5d5',
  'decor:haystack': '#faf0d3',
  'decor:brook': '#dff0f5',
  'town:cottage': '#f7e4dc',
  'town:block': '#f7e5dc',
  'town:stall': '#fbf0d8',
  'town:fountain': '#e1eff4',
  'town:playground': '#faeada',
  'town:cafe': '#f3e5da',
  'town:shop': '#e5eedf',
  'town:seedstore': '#f5ebd8',
  'town:feeder': '#f2e6d8',
  'town:firehouse': '#f8dfdc',
  'town:inn': '#f3e2dd',
  'town:harbor': '#dfecf3',
  'town:chapel': '#eeeae2',
  'town:church': '#f2ede3',
  'town:tower': '#eae6de',
  'town:townhall': '#f5e3dc',
  'town:port': '#dce9f0',
  'farm:barn': '#f7e2da',
  'farm:coop': '#f2e6d8',
  'farm:apiary': '#fbf1d3',
  'farm:mill': '#f2eadc',
  'farm:dairy': '#f3efe8',
  'farm:boathouse': '#e0ecf1',
  'farm:bakery': '#f9ecd8',
  'farm:orchard': '#f4e0db',
  'farm:greenhouse': '#e1f0ec',
  'farm:belltower': '#fbf0d7',
};

export function uiIcon(name, opts = {}) {
  const body = UI_BODIES[name];
  if (!body) return '';
  return uiSvg(body, opts);
}

export function itemIcon(kind, key) {
  const body = ITEM_BODIES[`${kind}:${key}`];
  if (body) return itemSvg(body);
  return uiSvg(UI_BODIES.studio, { size: 18 });
}

export function itemIconBg(kind, key) {
  return BG_MAP[`${kind}:${key}`] || '#efe8da';
}
