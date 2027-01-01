for (let i = 0; i < 300 && !window.__game; i++) await new Promise((ok) => setTimeout(ok, 100))
const names = window.__game.save.pets.map((p) => p.name)
if (names[0] !== '맥북이') throw new Error('the pets are gone: ' + names)
return names.join()
