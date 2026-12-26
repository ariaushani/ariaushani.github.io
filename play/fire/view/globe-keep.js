// The light and the ink of pixel.js are shared by all pictures. Whoever changes them for a picture of his own puts them back afterwards:
//   const keep = createKeep(px);   keep.save();  …set what you like, px.render(scene)…  keep.back();
export function createKeep(px) {
    const U = px.uniforms, all = []; for (const k of ['uTime', 'uWind', 'uSun', 'uSunColor', 'uSky', 'uGroundLight', 'uFog', 'uCloud', 'uReach', 'uNight', 'uSnow', 'uWet', 'uLampCount']) if (U[k]) all.push(U[k]); for (const k of ['uSpan', 'uRain', 'uSnowing', 'uInk', 'uRush', 'uGrade']) if (px.ink[k]) all.push(px.ink[k]); for (const k of ['uGlowing', 'uFade']) if (px.show[k]) all.push(px.show[k]);
    const old = all.map(u => u.value?.clone ? u.value.clone() : u.value);
    return { save() { for (let i = 0; i < all.length; i++) { const v = all[i].value; if (v?.copy) old[i].copy(v); else old[i] = v; } }, back() { for (let i = 0; i < all.length; i++) { const v = all[i].value; if (v?.copy) v.copy(old[i]); else all[i].value = old[i]; } } };
}
