/* As Chaves de Cinza — Compêndio de monstros, geradores, mapas e mundos.
   Script clássico (sem módulos) p/ funcionar via file://; carregado
   na ordem pelo index.html. Não mude a ordem sem testar. */
// ===== COMPÊNDIO DE MONSTROS EXPANDIDO + GERADORES DO MESTRE =====
// Resumos próprios de 1 frase; números clássicos do D&D 5e.
const CR_XP={'0':10,'1/8':25,'1/4':50,'1/2':100,'1':200,'2':450,'3':700,'4':1100,
 '5':1800,'6':2300,'7':2900,'8':3900,'9':5000,'10':5900,'11':7200,'12':8400,
 '13':10000,'14':11500,'15':13000,'16':15000,'17':18000,'18':20000,'19':22000,
 '20':25000,'21':33000,'22':41000,'23':50000,'24':62000,'25':75000,'26':90000,
 '27':105000,'28':120000,'29':135000,'30':155000};
const TYPE_COLOR={humanoide:'#38bdf8',fera:'#84cc16','morto-vivo':'#a78bfa',
 dragão:'#ef4444',gigante:'#f59e0b','demônio':'#dc2626',diabo:'#991b1b',
 'aberração':'#c026d3',monstruosidade:'#ea580c',elemental:'#06b6d4',fada:'#f472b6',
 celestial:'#facc15',constructo:'#94a3b8',planta:'#22c55e',limo:'#65a30d'};
const TYPE_EMOJI={humanoide:'🧑',fera:'🐺','morto-vivo':'💀',dragão:'🐲',
 gigante:'🧌','demônio':'😈',diabo:'👹','aberração':'👁️',monstruosidade:'🦁',
 elemental:'🌪️',fada:'🧚',celestial:'👼',constructo:'🤖',planta:'🌳',limo:'🫠'};
const OLD_MONSTER_META={
 Goblin:{type:'humanoide',env:['caverna','masmorra','floresta'],emoji:'👺',hpFormula:'2d6',senses:'visão no escuro 18 m',langs:'Comum, Goblin',traits:[['Fuga ágil','Desengajar/Esconder como ação bônus.']]},
 Lobo:{type:'fera',env:['floresta','planície'],emoji:'🐺',hpFormula:'2d8+2',senses:'faro e audição aguçados',langs:'—',traits:[['Táticas de bando','Vantagem com aliado adjacente ao alvo.']]},
 'Lobo Atroz':{type:'fera',env:['floresta','montanha'],emoji:'🐺',hpFormula:'5d10+10',senses:'faro e audição aguçados',langs:'—',traits:[['Táticas de bando','Vantagem com aliado adjacente ao alvo.']]},
 Esqueleto:{type:'morto-vivo',env:['masmorra','cemitério'],emoji:'💀',hpFormula:'2d8+4',senses:'visão no escuro 18 m',langs:'entende idiomas de vida',vuln:['contundente'],immune:['veneno'],traits:[['Morto-vivo','Imune a veneno e exaustão.']]},
 Zumbi:{type:'morto-vivo',env:['cemitério','masmorra','vila'],emoji:'🧟',hpFormula:'3d8+9',senses:'visão no escuro 18 m',langs:'entende idiomas de vida',immune:['veneno'],traits:[['Fortitude morta-viva','CON para continuar com 1 PV.']]},
 Orc:{type:'humanoide',env:['montanha','caverna','floresta'],emoji:'👹',hpFormula:'2d8+6',senses:'visão no escuro 18 m',langs:'Comum, Orc',traits:[['Agressivo','Avança rumo ao inimigo como ação bônus.']]},
 'Aranha Gigante':{type:'fera',env:['floresta','caverna'],emoji:'🕷️',hpFormula:'4d10+4',senses:'visão às cegas 3 m, visão no escuro 18 m',langs:'—',traits:[['Escalada de aranha','Anda por paredes/teto e teias.']]},
 Bandido:{type:'humanoide',env:['estrada','floresta','navio','mar'],emoji:'🏴‍☠️',hpFormula:'2d8+2',senses:'—',langs:'Comum',traits:[['Emboscada','Prefere número e surpresa.']]},
 Guarda:{type:'humanoide',env:['vila','cidade','castelo'],emoji:'💂',hpFormula:'2d8+2',senses:'—',langs:'Comum',traits:[['Dever','Protege posto, caravana ou portão.']]},
 Cultista:{type:'humanoide',env:['templo','masmorra'],emoji:'🕯️',hpFormula:'2d8',senses:'—',langs:'Comum',traits:[['Vantagem sombria','Vantagem contra enfeitiçado/amedrontado.']]},
 Ogro:{type:'gigante',env:['montanha','floresta','caverna'],emoji:'🧌',hpFormula:'7d10+21',senses:'visão no escuro 18 m',langs:'Comum, Gigante',traits:[['Brutamontes','Força enorme, pouca cabeça.']]},
 Bugbear:{type:'humanoide',env:['floresta','masmorra'],emoji:'👺',hpFormula:'5d8+5',senses:'visão no escuro 18 m',langs:'Comum, Goblin',traits:[['Ataque surpresa','+2d6 se pegar o alvo surpreso.'],['Membros longos','Alcance corpo a corpo +1,5 m.']]},
 Hobgoblin:{type:'humanoide',env:['masmorra','castelo'],emoji:'🎖️',hpFormula:'2d8+2',senses:'visão no escuro 18 m',langs:'Comum, Goblin',traits:[['Vantagem marcial','+2d6 com aliado adjacente ao alvo.']]},
 Kobold:{type:'humanoide',env:['caverna','masmorra'],emoji:'🦎',hpFormula:'2d6-2',senses:'visão no escuro 18 m',langs:'Comum, Dracônico',traits:[['Táticas de bando','Vantagem com aliado adjacente.'],['Sensível ao sol','Desvantagem sob luz solar.']]},
 'Rato Gigante':{type:'fera',env:['masmorra','cidade','esgoto'],emoji:'🐀',hpFormula:'2d6',senses:'visão no escuro 18 m, faro aguçado',langs:'—',traits:[['Táticas de bando','Vantagem com aliado adjacente.']]}};
COMPENDIUM_MONSTERS.push(...[{"name": "Plebeu", "cr": "0", "type": "humanoide", "env": ["vila", "cidade", "taverna"], "ac": 10, "hp": 4, "hpFormula": "1d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 10, "CON": 10, "INT": 10, "SAB": 10, "CAR": 10}, "attacks": [{"name": "Clava", "bonus": 2, "dmgFormula": "1d4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Morador comum", "Sem treinamento de combate; foge de perigo."]], "desc": "Sem treinamento de combate; foge de perigo.", "emoji": "🧑"}, {"name": "Acólito", "cr": "1/4", "type": "humanoide", "env": ["templo", "vila", "cidade"], "ac": 10, "hp": 9, "hpFormula": "2d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 10, "CON": 10, "INT": 10, "SAB": 14, "CAR": 11}, "attacks": [{"name": "Clava", "bonus": 2, "dmgFormula": "1d4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Chama Sagrada", "bonus": 4, "dmgFormula": "1d8", "dmgType": "radiante", "rangeM": 18, "props": "truque; resist. DES"}], "traits": [["Conjurador", "Magias de clérigo: Luz, Orientação, Curar Ferimentos, Santuário (CD 12)."]], "desc": "Magias de clérigo: Luz, Orientação, Curar Ferimentos, Santuário (CD 12).", "spells": ["Luz", "Orientação", "Curar Ferimentos", "Santuário"], "emoji": "🙏"}, {"name": "Sacerdote", "cr": "2", "type": "humanoide", "env": ["templo", "vila", "cidade"], "ac": 13, "hp": 27, "hpFormula": "5d8+5", "speedM": 9, "attrs": {"FOR": 10, "DES": 10, "CON": 12, "INT": 13, "SAB": 16, "CAR": 13}, "attacks": [{"name": "Maça", "bonus": 2, "dmgFormula": "1d6", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Chama Sagrada", "bonus": 5, "dmgFormula": "1d8", "dmgType": "radiante", "rangeM": 18, "props": "truque; resist. DES"}], "traits": [["Conjurador", "Magias de clérigo até 3º nível (CD 13)."], ["Cura divina", "Prioriza curar aliados e expulsar mortos-vivos."]], "desc": "Magias de clérigo até 3º nível (CD 13).", "spells": ["Luz", "Orientação", "Curar Ferimentos", "Palavra de Cura", "Bênção", "Espíritos Guardiões", "Dissipar Magia"], "emoji": "⛪"}, {"name": "Mago NPC", "cr": "6", "type": "humanoide", "env": ["torre", "cidade", "masmorra"], "ac": 12, "hp": 40, "hpFormula": "9d8", "speedM": 9, "attrs": {"FOR": 9, "DES": 14, "CON": 11, "INT": 17, "SAB": 12, "CAR": 11}, "attacks": [{"name": "Adaga", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 6, "props": ""}, {"name": "Raio de Fogo", "bonus": 6, "dmgFormula": "2d10", "dmgType": "fogo", "rangeM": 36, "props": "truque"}, {"name": "Míssil Mágico", "bonus": 6, "dmgFormula": "3d4+3", "dmgType": "força", "rangeM": 36, "props": "3 dardos automáticos"}], "traits": [["Conjurador", "Magias de mago até 5º nível (CD 14)."], ["Recuperação arcana", "Recupera espaços no descanso curto."]], "desc": "Magias de mago até 5º nível (CD 14).", "spells": ["Raio de Fogo", "Luz", "Mãos Mágicas", "Míssil Mágico", "Escudo Arcano", "Armadura de Mago", "Passo Nebuloso", "Invisibilidade", "Bola de Fogo", "Contramagia"], "emoji": "🧙"}, {"name": "Arquimago", "cr": "12", "type": "humanoide", "env": ["torre", "cidade", "masmorra"], "ac": 12, "hp": 99, "hpFormula": "18d8+18", "speedM": 9, "attrs": {"FOR": 10, "DES": 14, "CON": 12, "INT": 20, "SAB": 15, "CAR": 16}, "attacks": [{"name": "Adaga", "bonus": 6, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 6, "props": ""}, {"name": "Raio de Fogo", "bonus": 11, "dmgFormula": "3d10", "dmgType": "fogo", "rangeM": 36, "props": "truque"}], "traits": [["Conjurador", "Magias de mago até 9º nível (CD 17)."], ["Resistência mágica", "Vantagem em resistências contra magias."]], "desc": "Magias de mago até 9º nível (CD 17).", "spells": ["Raio de Fogo", "Mãos Mágicas", "Míssil Mágico", "Escudo Arcano", "Passo Nebuloso", "Bola de Fogo", "Contramagia", "Porta Dimensional", "Muralha de Força", "Desintegrar", "Teleporte"], "emoji": "🔮"}, {"name": "Cavaleiro", "cr": "3", "type": "humanoide", "env": ["castelo", "vila", "estrada"], "ac": 18, "hp": 52, "hpFormula": "8d8+16", "speedM": 9, "attrs": {"FOR": 16, "DES": 11, "CON": 14, "INT": 11, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Espada longa", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Besta pesada", "bonus": 2, "dmgFormula": "1d10", "dmgType": "perfurante", "rangeM": 30, "props": "munição"}], "traits": [["Ataque múltiplo", "Dois ataques corpo a corpo."], ["Liderança", "Aliados próximos ganham vantagem por 1 turno (1×/descanso)."]], "desc": "Dois ataques corpo a corpo.", "emoji": "🛡️"}, {"name": "Capitão Bandido", "cr": "2", "type": "humanoide", "env": ["estrada", "floresta", "vila"], "ac": 15, "hp": 65, "hpFormula": "10d8+20", "speedM": 9, "attrs": {"FOR": 15, "DES": 16, "CON": 14, "INT": 14, "SAB": 11, "CAR": 14}, "attacks": [{"name": "Cimitarra", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Adaga", "bonus": 5, "dmgFormula": "1d4+3", "dmgType": "perfurante", "rangeM": 6, "props": ""}], "traits": [["Ataque múltiplo", "Dois ataques corpo a corpo e um à distância."], ["Reação de defesa", "+2 na CA contra um ataque corpo a corpo."]], "desc": "Dois ataques corpo a corpo e um à distância.", "emoji": "🏴‍☠️"}, {"name": "Fanático Cultista", "cr": "2", "type": "humanoide", "env": ["templo", "masmorra", "caverna"], "ac": 13, "hp": 33, "hpFormula": "6d8+6", "speedM": 9, "attrs": {"FOR": 11, "DES": 14, "CON": 12, "INT": 10, "SAB": 13, "CAR": 14}, "attacks": [{"name": "Adaga", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 6, "props": "2 ataques"}], "traits": [["Conjurador", "Magias até 4º nível (CD 11)."], ["Vantagem sombria", "Vantagem contra enfeitiçado e amedrontado."]], "desc": "Magias até 4º nível (CD 11).", "spells": ["Luz", "Taumaturgia", "Comando", "Escudo da Fé", "Paralisar Pessoa", "Espíritos Guardiões"], "emoji": "🕯️"}, {"name": "Druida NPC", "cr": "2", "type": "humanoide", "env": ["floresta", "pântano", "vila"], "ac": 11, "hp": 27, "hpFormula": "5d8+5", "speedM": 9, "attrs": {"FOR": 10, "DES": 12, "CON": 13, "INT": 12, "SAB": 15, "CAR": 11}, "attacks": [{"name": "Bordão", "bonus": 2, "dmgFormula": "1d6", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Chicote de Espinhos", "bonus": 4, "dmgFormula": "1d6", "dmgType": "perfurante", "rangeM": 9, "props": "truque; puxa 3 m"}], "traits": [["Conjurador", "Magias de druida até 3º nível (CD 12)."]], "desc": "Magias de druida até 3º nível (CD 12).", "spells": ["Druidismo", "Produzir Chama", "Enredar", "Curar Ferimentos", "Esfera Flamejante", "Crescer Plantas"], "emoji": "🌿"}, {"name": "Bardo NPC", "cr": "2", "type": "humanoide", "env": ["taverna", "vila", "cidade"], "ac": 12, "hp": 27, "hpFormula": "5d8+5", "speedM": 9, "attrs": {"FOR": 10, "DES": 14, "CON": 12, "INT": 12, "SAB": 11, "CAR": 16}, "attacks": [{"name": "Rapieira", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Zombaria Viciosa", "bonus": 5, "dmgFormula": "1d4", "dmgType": "psíquico", "rangeM": 18, "props": "truque; resist. SAB"}], "traits": [["Inspiração", "Aliado soma 1d6 num teste/ataque."], ["Conjurador", "Magias até 3º nível (CD 13)."]], "desc": "Aliado soma 1d6 num teste/ataque.", "spells": ["Luz", "Mãos Mágicas", "Zombaria Viciosa", "Sono", "Curar Ferimentos", "Invisibilidade", "Sugestão"], "emoji": "🎵"}, {"name": "Gladiador", "cr": "5", "type": "humanoide", "env": ["cidade", "arena"], "ac": 16, "hp": 112, "hpFormula": "15d8+45", "speedM": 9, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 10, "SAB": 12, "CAR": 15}, "attacks": [{"name": "Lança", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "3 ataques"}, {"name": "Escudo (pancada)", "bonus": 7, "dmgFormula": "2d4+4", "dmgType": "contundente", "rangeM": 1.5, "props": "resist. FOR ou caído"}], "traits": [["Ataque múltiplo", "Três ataques corpo a corpo."], ["Bravura", "Vantagem contra amedrontado."]], "desc": "Três ataques corpo a corpo.", "emoji": "⚔️"}, {"name": "Veterano", "cr": "3", "type": "humanoide", "env": ["castelo", "estrada", "vila"], "ac": 17, "hp": 58, "hpFormula": "9d8+18", "speedM": 9, "attrs": {"FOR": 16, "DES": 13, "CON": 14, "INT": 10, "SAB": 11, "CAR": 10}, "attacks": [{"name": "Espada longa", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Espada curta", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Besta pesada", "bonus": 3, "dmgFormula": "1d10+1", "dmgType": "perfurante", "rangeM": 30, "props": ""}], "traits": [["Ataque múltiplo", "Dois ataques com espada longa e um com curta."]], "desc": "Dois ataques com espada longa e um com curta.", "emoji": "🪖"}, {"name": "Assassino", "cr": "8", "type": "humanoide", "env": ["cidade", "masmorra"], "ac": 15, "hp": 78, "hpFormula": "12d8+24", "speedM": 9, "attrs": {"FOR": 11, "DES": 16, "CON": 14, "INT": 13, "SAB": 11, "CAR": 10}, "attacks": [{"name": "Espada curta", "bonus": 6, "dmgFormula": "1d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "2 ataques + veneno 7d6 (CON CD 15 metade)"}, {"name": "Besta leve", "bonus": 6, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 24, "props": "+ veneno"}], "traits": [["Assassinar", "Crítico em alvo surpreso; vantagem contra quem não agiu."], ["Evasão", "Metade/nenhum dano em efeito de DES."]], "desc": "Crítico em alvo surpreso; vantagem contra quem não agiu.", "emoji": "🗡️"}, {"name": "Espião", "cr": "1", "type": "humanoide", "env": ["cidade", "taverna"], "ac": 12, "hp": 27, "hpFormula": "6d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 15, "CON": 10, "INT": 12, "SAB": 14, "CAR": 16}, "attacks": [{"name": "Espada curta", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Besta de mão", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 9, "props": ""}], "traits": [["Ataque furtivo", "+2d6 com vantagem ou aliado adjacente."], ["Ação ardilosa", "Disparada/Desengajar/Esconder como ação bônus."]], "desc": "+2d6 com vantagem ou aliado adjacente.", "emoji": "🕵️"}, {"name": "Berserker", "cr": "2", "type": "humanoide", "env": ["floresta", "montanha", "estrada"], "ac": 13, "hp": 67, "hpFormula": "9d8+27", "speedM": 9, "attrs": {"FOR": 16, "DES": 12, "CON": 17, "INT": 9, "SAB": 11, "CAR": 9}, "attacks": [{"name": "Machado grande", "bonus": 5, "dmgFormula": "1d12+3", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Fúria descuidada", "Vantagem nos ataques; ataques contra ele também têm vantagem."]], "desc": "Vantagem nos ataques; ataques contra ele também têm vantagem.", "emoji": "🪓"}, {"name": "Nobre", "cr": "1/8", "type": "humanoide", "env": ["cidade", "castelo"], "ac": 15, "hp": 9, "hpFormula": "2d8", "speedM": 9, "attrs": {"FOR": 11, "DES": 12, "CON": 11, "INT": 12, "SAB": 14, "CAR": 16}, "attacks": [{"name": "Rapieira", "bonus": 3, "dmgFormula": "1d8+1", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Posição privilegiada", "Influência e guardas por perto."]], "desc": "Influência e guardas por perto.", "emoji": "👑"}, {"name": "Xamã Goblin", "cr": "3", "type": "humanoide", "env": ["caverna", "masmorra", "floresta"], "ac": 13, "hp": 27, "hpFormula": "6d6+6", "speedM": 9, "attrs": {"FOR": 8, "DES": 14, "CON": 12, "INT": 10, "SAB": 14, "CAR": 10}, "attacks": [{"name": "Cimitarra", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Raio de Fogo", "bonus": 4, "dmgFormula": "2d10", "dmgType": "fogo", "rangeM": 36, "props": "truque"}], "traits": [["Conjurador", "Magias até 4º nível (CD 12)."], ["Fuga ágil", "Desengajar/Esconder como ação bônus."]], "desc": "Magias até 4º nível (CD 12).", "spells": ["Luz", "Bênção", "Escuridão", "Raio Ardente", "Passo Nebuloso"], "emoji": "👺"}, {"name": "Chefe Orc", "cr": "4", "type": "humanoide", "env": ["montanha", "caverna", "floresta"], "ac": 16, "hp": 93, "hpFormula": "11d8+44", "speedM": 9, "attrs": {"FOR": 18, "DES": 12, "CON": 18, "INT": 11, "SAB": 11, "CAR": 16}, "attacks": [{"name": "Machado grande", "bonus": 6, "dmgFormula": "1d12+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Azagaia", "bonus": 6, "dmgFormula": "1d6+4", "dmgType": "perfurante", "rangeM": 9, "props": ""}], "traits": [["Grito de batalha", "Aliados a 9 m ganham vantagem por 1 turno."], ["Agressivo", "Move-se rumo ao inimigo como ação bônus."]], "desc": "Aliados a 9 m ganham vantagem por 1 turno.", "emoji": "👹"}, {"name": "Gnoll", "cr": "1/2", "type": "humanoide", "env": ["floresta", "deserto", "estrada"], "ac": 15, "hp": 22, "hpFormula": "5d8", "speedM": 9, "attrs": {"FOR": 14, "DES": 12, "CON": 11, "INT": 6, "SAB": 10, "CAR": 7}, "attacks": [{"name": "Lança", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Arco longo", "bonus": 3, "dmgFormula": "1d8+1", "dmgType": "perfurante", "rangeM": 45, "props": ""}], "traits": [["Frenesi", "Ao derrubar criatura, move metade e morde como ação bônus."]], "desc": "Ao derrubar criatura, move metade e morde como ação bônus.", "emoji": "🐺"}, {"name": "Kobold Alado", "cr": "1/4", "type": "humanoide", "env": ["caverna", "montanha"], "ac": 13, "hp": 7, "hpFormula": "3d6-3", "speedM": 9, "attrs": {"FOR": 7, "DES": 15, "CON": 9, "INT": 8, "SAB": 7, "CAR": 8}, "attacks": [{"name": "Adaga", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 6, "props": ""}, {"name": "Pedra de queda", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "contundente", "rangeM": 18, "props": "de cima"}], "traits": [["Táticas de bando", "Vantagem com aliado adjacente ao alvo."], ["Voo", "Deslocamento de voo 9 m."]], "desc": "Vantagem com aliado adjacente ao alvo.", "size": 1, "emoji": "🦎"}, {"name": "Hobgoblin Capitão", "cr": "3", "type": "humanoide", "env": ["masmorra", "castelo", "estrada"], "ac": 17, "hp": 39, "hpFormula": "6d8+12", "speedM": 9, "attrs": {"FOR": 15, "DES": 14, "CON": 14, "INT": 12, "SAB": 10, "CAR": 13}, "attacks": [{"name": "Espada longa", "bonus": 5, "dmgFormula": "1d8+2", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Azagaia", "bonus": 5, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 9, "props": ""}], "traits": [["Vantagem marcial", "+2d6 com aliado adjacente ao alvo."], ["Liderança", "Aliados próximos ganham vantagem."]], "desc": "+2d6 com aliado adjacente ao alvo.", "emoji": "🎖️"}, {"name": "Oni", "cr": "7", "type": "gigante", "env": ["montanha", "floresta", "masmorra"], "ac": 16, "hp": 110, "hpFormula": "13d10+39", "speedM": 9, "attrs": {"FOR": 19, "DES": 11, "CON": 16, "INT": 14, "SAB": 12, "CAR": 15}, "attacks": [{"name": "Glaive", "bonus": 7, "dmgFormula": "1d10+4", "dmgType": "cortante", "rangeM": 3, "props": "2 ataques"}, {"name": "Cone de Frio", "bonus": 0, "dmgFormula": "8d8", "dmgType": "gélido", "rangeM": 18, "props": "resist. CON CD 15 metade"}], "traits": [["Regeneração", "Recupera 10 PV/turno."], ["Magia inata", "Escuridão, Invisibilidade, Sono, Forma Gasosa."]], "desc": "Recupera 10 PV/turno.", "spells": ["Escuridão", "Invisibilidade", "Sono", "Forma Gasosa", "Cone de Frio"], "size": 2, "emoji": "👹"}, {"name": "Troll", "cr": "5", "type": "gigante", "env": ["pântano", "caverna", "floresta"], "ac": 15, "hp": 84, "hpFormula": "8d10+40", "speedM": 9, "attrs": {"FOR": 18, "DES": 13, "CON": 20, "INT": 7, "SAB": 9, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "1d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Regeneração", "Recupera 10 PV/turno; ácido/fogo param a regeneração."], ["Faro aguçado", "Vantagem em Percepção por olfato."]], "desc": "Recupera 10 PV/turno; ácido/fogo param a regeneração.", "size": 2, "emoji": "🧌"}, {"name": "Ettin", "cr": "4", "type": "gigante", "env": ["montanha", "floresta"], "ac": 12, "hp": 85, "hpFormula": "10d10+30", "speedM": 12, "attrs": {"FOR": 21, "DES": 8, "CON": 17, "INT": 6, "SAB": 10, "CAR": 8}, "attacks": [{"name": "Machado de batalha", "bonus": 7, "dmgFormula": "2d8+5", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Estrela da manhã", "bonus": 7, "dmgFormula": "2d8+5", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Duas cabeças", "Vantagem contra cego, surdo, atordoado, inconsciente."], ["Sono vigilante", "Uma cabeça sempre acordada."]], "desc": "Vantagem contra cego, surdo, atordoado, inconsciente.", "size": 2, "emoji": "👥"}, {"name": "Gigante da Colina", "cr": "5", "type": "gigante", "env": ["montanha", "floresta"], "ac": 13, "hp": 105, "hpFormula": "10d12+40", "speedM": 12, "attrs": {"FOR": 21, "DES": 8, "CON": 19, "INT": 5, "SAB": 9, "CAR": 6}, "attacks": [{"name": "Clava grande", "bonus": 8, "dmgFormula": "3d8+5", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Pedra", "bonus": 8, "dmgFormula": "3d10+5", "dmgType": "contundente", "rangeM": 18, "props": ""}], "traits": [["Brutamontes", "Come tudo que alcança; pouco cérebro."]], "desc": "Come tudo que alcança; pouco cérebro.", "size": 3, "emoji": "⛰️", "resist": [], "immune": []}, {"name": "Gigante de Pedra", "cr": "7", "type": "gigante", "env": ["montanha", "caverna"], "ac": 17, "hp": 126, "hpFormula": "11d12+55", "speedM": 12, "attrs": {"FOR": 23, "DES": 15, "CON": 20, "INT": 10, "SAB": 12, "CAR": 9}, "attacks": [{"name": "Clava grande", "bonus": 9, "dmgFormula": "3d8+6", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Pedra", "bonus": 9, "dmgFormula": "4d10+6", "dmgType": "contundente", "rangeM": 18, "props": "derruba voadores"}], "traits": [["Arremessador nato", "Pedras com alcance e precisão."]], "desc": "Pedras com alcance e precisão.", "size": 3, "emoji": "🪨", "resist": [], "immune": []}, {"name": "Gigante do Gelo", "cr": "8", "type": "gigante", "env": ["montanha", "ártico"], "ac": 15, "hp": 138, "hpFormula": "12d12+60", "speedM": 12, "attrs": {"FOR": 23, "DES": 9, "CON": 21, "INT": 9, "SAB": 10, "CAR": 12}, "attacks": [{"name": "Machado grande", "bonus": 9, "dmgFormula": "3d12+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Pedra", "bonus": 9, "dmgFormula": "4d10+6", "dmgType": "contundente", "rangeM": 18, "props": ""}], "traits": [["Resistência a frio", "Dano gélido pela metade."]], "desc": "Dano gélido pela metade.", "size": 3, "emoji": "❄️", "resist": ["gélido"], "immune": []}, {"name": "Gigante do Fogo", "cr": "9", "type": "gigante", "env": ["montanha", "masmorra"], "ac": 18, "hp": 162, "hpFormula": "13d12+78", "speedM": 12, "attrs": {"FOR": 25, "DES": 9, "CON": 23, "INT": 10, "SAB": 14, "CAR": 13}, "attacks": [{"name": "Espada grande", "bonus": 10, "dmgFormula": "6d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Pedra", "bonus": 10, "dmgFormula": "4d10+7", "dmgType": "contundente", "rangeM": 18, "props": ""}], "traits": [["Imune a fogo", "Dano de fogo não afeta."]], "desc": "Dano de fogo não afeta.", "size": 3, "emoji": "🔥", "resist": [], "immune": ["fogo"]}, {"name": "Gigante das Nuvens", "cr": "9", "type": "gigante", "env": ["montanha", "céu"], "ac": 14, "hp": 200, "hpFormula": "16d12+96", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 22, "INT": 12, "SAB": 16, "CAR": 16}, "attacks": [{"name": "Estrela da manhã", "bonus": 12, "dmgFormula": "3d8+8", "dmgType": "perfurante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Pedra", "bonus": 12, "dmgFormula": "4d10+8", "dmgType": "contundente", "rangeM": 18, "props": ""}], "traits": [["Faro aguçado", "Percebe pelo cheiro."], ["Magia inata", "Névoa Obscurecente, Levitação."]], "desc": "Percebe pelo cheiro.", "size": 3, "emoji": "☁️", "resist": [], "immune": []}, {"name": "Gigante da Tempestade", "cr": "13", "type": "gigante", "env": ["mar", "montanha"], "ac": 16, "hp": 230, "hpFormula": "20d12+100", "speedM": 12, "attrs": {"FOR": 29, "DES": 14, "CON": 20, "INT": 16, "SAB": 18, "CAR": 18}, "attacks": [{"name": "Espada grande", "bonus": 14, "dmgFormula": "6d6+9", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Relâmpago", "bonus": 0, "dmgFormula": "12d8", "dmgType": "elétrico", "rangeM": 150, "props": "resist. DES CD 17 metade"}], "traits": [["Anfíbio", "Respira ar e água."], ["Imune a elétrico/trovejante", "Raios não o afetam."]], "desc": "Respira ar e água.", "size": 3, "emoji": "⚡", "resist": [], "immune": ["elétrico", "trovejante"]}, {"name": "Carniçal", "cr": "1", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 12, "hp": 22, "hpFormula": "5d8", "speedM": 9, "attrs": {"FOR": 13, "DES": 15, "CON": 10, "INT": 7, "SAB": 10, "CAR": 6}, "attacks": [{"name": "Mordida", "bonus": 2, "dmgFormula": "2d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 4, "dmgFormula": "2d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": "resist. CON CD 10 ou paralisado"}], "traits": [["Paralisia", "Garras podem paralisar (elfos imunes)."]], "desc": "Garras podem paralisar (elfos imunes).", "emoji": "🧟"}, {"name": "Sombra", "cr": "1/2", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 12, "hp": 16, "hpFormula": "3d8+3", "speedM": 12, "attrs": {"FOR": 6, "DES": 14, "CON": 13, "INT": 6, "SAB": 10, "CAR": 8}, "attacks": [{"name": "Toque drenante", "bonus": 4, "dmgFormula": "2d6+2", "dmgType": "necrótico", "rangeM": 1.5, "props": "FOR do alvo -1d4"}], "traits": [["Incorpóreo", "Atravessa objetos; fraca sob luz do sol."]], "desc": "Atravessa objetos; fraca sob luz do sol.", "emoji": "👤", "resist": ["ácido", "fogo", "elétrico", "trovejante"], "immune": ["necrótico", "veneno"]}, {"name": "Espectro", "cr": "1", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 12, "hp": 22, "hpFormula": "5d8", "speedM": 15, "attrs": {"FOR": 1, "DES": 14, "CON": 11, "INT": 10, "SAB": 10, "CAR": 11}, "attacks": [{"name": "Dreno de vida", "bonus": 4, "dmgFormula": "3d6", "dmgType": "necrótico", "rangeM": 1.5, "props": "PV máximo reduz; resist. CON CD 10"}], "traits": [["Incorpóreo", "Atravessa objetos."], ["Sensibilidade ao sol", "Desvantagem sob luz solar."]], "desc": "Atravessa objetos.", "emoji": "👻", "resist": ["ácido", "fogo", "elétrico", "trovejante"], "immune": ["necrótico", "veneno"]}, {"name": "Aparição", "cr": "4", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 13, "hp": 45, "hpFormula": "9d8+9", "speedM": 12, "attrs": {"FOR": 6, "DES": 16, "CON": 13, "INT": 10, "SAB": 12, "CAR": 15}, "attacks": [{"name": "Dreno de vida", "bonus": 6, "dmgFormula": "4d8+3", "dmgType": "necrótico", "rangeM": 1.5, "props": "resist. CON CD 13"}], "traits": [["Incorpóreo", "Atravessa objetos."], ["Criar espectro", "Humanoide morto por ela vira espectro."]], "desc": "Atravessa objetos.", "emoji": "👻", "resist": ["ácido", "fogo", "elétrico", "trovejante"], "immune": ["necrótico", "veneno"]}, {"name": "Fantasma", "cr": "4", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 11, "hp": 45, "hpFormula": "10d8", "speedM": 12, "attrs": {"FOR": 7, "DES": 13, "CON": 10, "INT": 10, "SAB": 12, "CAR": 17}, "attacks": [{"name": "Toque murcho", "bonus": 5, "dmgFormula": "4d6+3", "dmgType": "necrótico", "rangeM": 1.5, "props": ""}, {"name": "Lamento horrível", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 9, "props": "resist. SAB CD 13 ou amedrontado/envelhece"}], "traits": [["Possessão", "Entra no corpo de humanoide."], ["Incorpóreo", "Atravessa objetos."]], "desc": "Entra no corpo de humanoide.", "emoji": "👻", "resist": ["ácido", "fogo", "elétrico", "trovejante"], "immune": ["necrótico", "veneno"]}, {"name": "Múmia", "cr": "3", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 11, "hp": 58, "hpFormula": "9d8+18", "speedM": 6, "attrs": {"FOR": 16, "DES": 8, "CON": 15, "INT": 6, "SAB": 10, "CAR": 12}, "attacks": [{"name": "Punho apodrecido", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "contundente", "rangeM": 1.5, "props": "+3d6 necrótico e maldição"}, {"name": "Olhar de pavor", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 18, "props": "resist. SAB CD 11 ou amedrontado/paralisado"}], "traits": [["Vulnerável a fogo", "Dano de fogo dobrado."]], "desc": "Dano de fogo dobrado.", "emoji": "🧻", "vuln": ["fogo"], "immune": ["necrótico", "veneno"]}, {"name": "Cria Vampírica", "cr": "5", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 15, "hp": 82, "hpFormula": "11d8+33", "speedM": 9, "attrs": {"FOR": 16, "DES": 16, "CON": 16, "INT": 11, "SAB": 10, "CAR": 12}, "attacks": [{"name": "Garras", "bonus": 6, "dmgFormula": "2d4+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Mordida", "bonus": 6, "dmgFormula": "1d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "cura metade do dano necrótico"}], "traits": [["Regeneração", "10 PV/turno fora do sol."], ["Escalada de aranha", "Anda por paredes/teto."]], "desc": "10 PV/turno fora do sol.", "emoji": "🧛", "resist": ["necrótico"], "immune": ["veneno"]}, {"name": "Vampiro", "cr": "13", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 16, "hp": 144, "hpFormula": "17d8+68", "speedM": 9, "attrs": {"FOR": 18, "DES": 18, "CON": 18, "INT": 17, "SAB": 15, "CAR": 18}, "attacks": [{"name": "Ataque desarmado", "bonus": 9, "dmgFormula": "1d8+4", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques; agarra"}, {"name": "Mordida", "bonus": 9, "dmgFormula": "1d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "+3d6 necrótico, cura"}], "traits": [["Charme", "Enfeitiça com o olhar (SAB CD 17)."], ["Forma de névoa/morcego", "Transforma-se à vontade."], ["Regeneração", "20 PV/turno fora do sol/água corrente."], ["Fraquezas", "Sol, água corrente, estaca, alho, símbolos."]], "desc": "Enfeitiça com o olhar (SAB CD 17).", "emoji": "🧛", "resist": ["necrótico"], "immune": ["veneno"]}, {"name": "Lich", "cr": "21", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 17, "hp": 135, "hpFormula": "18d8+54", "speedM": 9, "attrs": {"FOR": 11, "DES": 16, "CON": 16, "INT": 20, "SAB": 14, "CAR": 16}, "attacks": [{"name": "Toque paralisante", "bonus": 12, "dmgFormula": "3d6", "dmgType": "necrótico", "rangeM": 1.5, "props": "resist. CON CD 18 ou paralisado"}], "traits": [["Conjurador", "Magias de mago até 9º nível (CD 20)."], ["Resistência lendária", "3×/dia escolhe passar numa resistência."], ["Filactério", "Volta se o filactério não for destruído."]], "desc": "Magias de mago até 9º nível (CD 20).", "emoji": "💀", "spells": ["Raio de Fogo", "Míssil Mágico", "Escudo Arcano", "Passo Nebuloso", "Bola de Fogo", "Contramagia", "Porta Dimensional", "Desintegrar", "Palavra de Poder: Matar", "Desejo"], "resist": ["gélido", "elétrico", "necrótico"], "immune": ["veneno"]}, {"name": "Caveira Flamejante", "cr": "4", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 13, "hp": 40, "hpFormula": "9d4+18", "speedM": 12, "attrs": {"FOR": 1, "DES": 17, "CON": 14, "INT": 16, "SAB": 10, "CAR": 11}, "attacks": [{"name": "Raio de fogo", "bonus": 5, "dmgFormula": "3d6", "dmgType": "fogo", "rangeM": 18, "props": ""}, {"name": "Bola de fogo", "bonus": 0, "dmgFormula": "8d6", "dmgType": "fogo", "rangeM": 45, "props": "resist. DES CD 13 metade"}], "traits": [["Iluminação", "Luz forte a 4,5 m."], ["Imune a fogo", "Fogo não afeta."]], "desc": "Luz forte a 4,5 m.", "emoji": "💀", "immune": ["fogo", "veneno"]}, {"name": "Wight", "cr": "3", "type": "morto-vivo", "env": ["masmorra", "cemitério", "caverna"], "ac": 14, "hp": 45, "hpFormula": "6d8+18", "speedM": 9, "attrs": {"FOR": 15, "DES": 14, "CON": 16, "INT": 10, "SAB": 13, "CAR": 15}, "attacks": [{"name": "Espada longa", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Arco longo", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "perfurante", "rangeM": 45, "props": ""}, {"name": "Dreno de vida", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "necrótico", "rangeM": 1.5, "props": ""}], "traits": [["Criar zumbi", "Humanoide morto pelo dreno vira zumbi sob seu comando."]], "desc": "Humanoide morto pelo dreno vira zumbi sob seu comando.", "emoji": "🧟", "resist": ["necrótico"], "immune": ["veneno"]}, {"name": "Dragão Vermelho Filhote", "cr": "4", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Vermelho Jovem", "cr": "10", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Vermelho Adulto", "cr": "17", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Vermelho Ancião", "cr": "24", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 19 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Azul Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Azul Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Azul Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Azul Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Verde Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (veneno)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "veneno", "rangeM": 18, "props": "cone; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["veneno"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Verde Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (veneno)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "veneno", "rangeM": 18, "props": "cone; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["veneno"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Verde Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (veneno)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "veneno", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["veneno"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Verde Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (veneno)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "veneno", "rangeM": 18, "props": "cone; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["veneno"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Preto Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Preto Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Preto Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Preto Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Branco Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Branco Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Branco Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 16 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Branco Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Ouro Filhote", "cr": "4", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Ouro Jovem", "cr": "10", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Ouro Adulto", "cr": "17", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Ouro Ancião", "cr": "24", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "fogo", "rangeM": 18, "props": "cone; resist. DES/CON CD 19 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Prata Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Prata Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Prata Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Prata Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (gélido)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "gélido", "rangeM": 18, "props": "cone; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["gélido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Bronze Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Bronze Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Bronze Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Bronze Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (elétrico)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "elétrico", "rangeM": 27, "props": "linha; resist. DES/CON CD 18 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["elétrico"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Latão Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "fogo", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Latão Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "fogo", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Latão Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "fogo", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Latão Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (fogo)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "fogo", "rangeM": 27, "props": "linha; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["fogo"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Cobre Filhote", "cr": "2", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 17, "hp": 75, "hpFormula": "10d8+30", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 17, "INT": 12, "SAB": 11, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "5d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Cobre Jovem", "cr": "8", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 12, "attrs": {"FOR": 23, "DES": 10, "CON": 21, "INT": 14, "SAB": 13, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 9, "dmgFormula": "2d10+6", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "10d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 15 metade; recarrega no 5-6"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 2, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Cobre Adulto", "cr": "15", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 19, "hp": 256, "hpFormula": "19d12+133", "speedM": 12, "attrs": {"FOR": 27, "DES": 10, "CON": 25, "INT": 16, "SAB": 13, "CAR": 21}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d10+7", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "16d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 16 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "2d8+7", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 3, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Dragão Cobre Ancião", "cr": "22", "type": "dragão", "env": ["montanha", "caverna", "masmorra"], "ac": 22, "hp": 546, "hpFormula": "28d20+252", "speedM": 12, "attrs": {"FOR": 30, "DES": 10, "CON": 29, "INT": 18, "SAB": 15, "CAR": 23}, "attacks": [{"name": "Mordida", "bonus": 11, "dmgFormula": "2d10+8", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Garras", "bonus": 11, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro (ácido)", "bonus": 0, "dmgFormula": "26d6", "dmgType": "ácido", "rangeM": 27, "props": "linha; resist. DES/CON CD 17 metade; recarrega no 5-6"}, {"name": "Cauda", "bonus": 11, "dmgFormula": "2d8+8", "dmgType": "contundente", "rangeM": 4.5, "props": "ação lendária"}], "traits": [["Voo", "Deslocamento de voo 24 m."], ["Resistência lendária", "Adulto/ancião: 3×/dia passa numa resistência."], ["Presença amedrontadora", "Adulto/ancião: SAB ou amedrontado a 36 m."]], "desc": "Deslocamento de voo 24 m.", "size": 4, "emoji": "🐲", "immune": ["ácido"], "senses": "visão no escuro 36 m, percepção às cegas 18 m", "langs": "Comum, Dracônico"}, {"name": "Quasit", "cr": "1", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 13, "hp": 7, "hpFormula": "3d4", "speedM": 9, "attrs": {"FOR": 5, "DES": 17, "CON": 10, "INT": 7, "SAB": 10, "CAR": 10}, "attacks": [{"name": "Garras", "bonus": 4, "dmgFormula": "1d4+3", "dmgType": "cortante", "rangeM": 1.5, "props": "+ veneno 2d4 (CON CD 10)"}], "traits": [["Invisibilidade", "Ação: invisível até atacar."], ["Forma de morcego/centopeia/sapo", "Transforma-se."]], "desc": "Ação: invisível até atacar.", "size": 1, "emoji": "😈", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Dretch", "cr": "1/4", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 11, "hp": 18, "hpFormula": "4d6+4", "speedM": 9, "attrs": {"FOR": 11, "DES": 11, "CON": 12, "INT": 5, "SAB": 8, "CAR": 3}, "attacks": [{"name": "Mordida", "bonus": 2, "dmgFormula": "1d6", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 2, "dmgFormula": "1d4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Nuvem fétida", "Gás nauseante 1×/dia."]], "desc": "Gás nauseante 1×/dia.", "size": 1, "emoji": "👿", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Manes", "cr": "1/8", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 9, "hp": 9, "hpFormula": "2d6+2", "speedM": 9, "attrs": {"FOR": 8, "DES": 14, "CON": 10, "INT": 3, "SAB": 5, "CAR": 5}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "1d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Mortos-vivos do Abismo", "Retorna ao Abismo ao morrer."]], "desc": "Retorna ao Abismo ao morrer.", "size": 1, "emoji": "👿", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Hezrou", "cr": "8", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 16, "hp": 136, "hpFormula": "13d10+65", "speedM": 9, "attrs": {"FOR": 19, "DES": 17, "CON": 20, "INT": 5, "SAB": 12, "CAR": 13}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "2d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Fedor", "CON CD 14 ou envenenado a 3 m."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "CON CD 14 ou envenenado a 3 m.", "size": 2, "emoji": "🐸", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Vrock", "cr": "6", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 15, "hp": 104, "hpFormula": "11d10+44", "speedM": 9, "attrs": {"FOR": 17, "DES": 15, "CON": 18, "INT": 8, "SAB": 13, "CAR": 8}, "attacks": [{"name": "Bico", "bonus": 6, "dmgFormula": "2d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 6, "dmgFormula": "2d8+3", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Guincho atordoante", "CON CD 14 ou atordoado, 1×/dia."], ["Esporos venenosos", "Dano de veneno ao redor."]], "desc": "CON CD 14 ou atordoado, 1×/dia.", "size": 2, "emoji": "🦅", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Glabrezu", "cr": "9", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 17, "hp": 157, "hpFormula": "15d10+75", "speedM": 9, "attrs": {"FOR": 20, "DES": 15, "CON": 21, "INT": 19, "SAB": 17, "CAR": 16}, "attacks": [{"name": "Pinças", "bonus": 9, "dmgFormula": "2d10+5", "dmgType": "contundente", "rangeM": 3, "props": "2 ataques; agarra"}, {"name": "Garras", "bonus": 9, "dmgFormula": "2d4+5", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Magia inata", "Escuridão, Detectar Magia, Dissipar Magia, Palavra de Poder: Atordoar."]], "desc": "Escuridão, Detectar Magia, Dissipar Magia, Palavra de Poder: Atordoar.", "size": 2, "emoji": "🦀", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Nalfeshnee", "cr": "13", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 18, "hp": 184, "hpFormula": "16d10+96", "speedM": 9, "attrs": {"FOR": 21, "DES": 10, "CON": 22, "INT": 19, "SAB": 12, "CAR": 15}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "2d8+5", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 10, "dmgFormula": "2d6+5", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Luz horrível", "SAB CD 15 ou amedrontado."], ["Teleporte", "Até 36 m."]], "desc": "SAB CD 15 ou amedrontado.", "size": 2, "emoji": "🐗", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Marilith", "cr": "16", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 18, "hp": 189, "hpFormula": "18d10+90", "speedM": 9, "attrs": {"FOR": 18, "DES": 20, "CON": 20, "INT": 18, "SAB": 16, "CAR": 20}, "attacks": [{"name": "Espadas longas", "bonus": 9, "dmgFormula": "2d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": "6 ataques"}, {"name": "Cauda", "bonus": 9, "dmgFormula": "2d10+4", "dmgType": "contundente", "rangeM": 3, "props": "agarra"}], "traits": [["Reação parry", "+5 CA contra um ataque."], ["Teleporte", "Até 36 m."]], "desc": "+5 CA contra um ataque.", "size": 2, "emoji": "🐍", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Balor", "cr": "19", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 19, "hp": 262, "hpFormula": "21d10+147", "speedM": 9, "attrs": {"FOR": 26, "DES": 15, "CON": 24, "INT": 20, "SAB": 16, "CAR": 22}, "attacks": [{"name": "Espada longa", "bonus": 14, "dmgFormula": "3d8+8", "dmgType": "cortante", "rangeM": 1.5, "props": "+3d8 elétrico"}, {"name": "Chicote", "bonus": 14, "dmgFormula": "2d6+8", "dmgType": "cortante", "rangeM": 9, "props": "puxa e +3d6 fogo"}], "traits": [["Aura de fogo", "5 de fogo ao começar turno a 1,5 m."], ["Explosão da morte", "20d6 fogo ao morrer."]], "desc": "5 de fogo ao começar turno a 1,5 m.", "size": 2, "emoji": "🔥", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Chasme", "cr": "6", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 15, "hp": 84, "hpFormula": "11d8+33", "speedM": 9, "attrs": {"FOR": 16, "DES": 15, "CON": 16, "INT": 11, "SAB": 10, "CAR": 10}, "attacks": [{"name": "Garras", "bonus": 5, "dmgFormula": "2d4+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Probóscide", "bonus": 5, "dmgFormula": "2d4+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "drena PV"}], "traits": [["Zumbido", "CON CD 12 ou inconsciente."]], "desc": "CON CD 12 ou inconsciente.", "size": 2, "emoji": "🦟", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Barlgura", "cr": "5", "type": "demônio", "env": ["abismo", "masmorra", "caverna"], "ac": 15, "hp": 68, "hpFormula": "8d10+24", "speedM": 9, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 7, "SAB": 14, "CAR": 9}, "attacks": [{"name": "Mordida", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Punhos", "bonus": 6, "dmgFormula": "1d10+4", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Invisibilidade", "Ação: invisível até atacar."], ["Salto imenso", "Salta 12 m."]], "desc": "Ação: invisível até atacar.", "size": 2, "emoji": "🦍", "resist": ["frio", "fogo", "elétrico"], "immune": ["veneno"], "langs": "Abissal, telepatia"}, {"name": "Lêmure", "cr": "0", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 7, "hp": 13, "hpFormula": "3d6+3", "speedM": 9, "attrs": {"FOR": 10, "DES": 5, "CON": 11, "INT": 1, "SAB": 11, "CAR": 3}, "attacks": [{"name": "Punho", "bonus": 3, "dmgFormula": "1d4+1", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Mente diabólica", "Imune a enfeitiçado/amedrontado."]], "desc": "Imune a enfeitiçado/amedrontado.", "size": 1, "emoji": "🫠", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Imp", "cr": "1", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 13, "hp": 10, "hpFormula": "3d4+3", "speedM": 9, "attrs": {"FOR": 6, "DES": 17, "CON": 13, "INT": 11, "SAB": 12, "CAR": 14}, "attacks": [{"name": "Ferrão", "bonus": 5, "dmgFormula": "1d4+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "+ veneno 3d6 (CON CD 11 metade)"}], "traits": [["Invisibilidade", "Ação: invisível até atacar."], ["Forma de corvo/rato/aranha", "Transforma-se."]], "desc": "Ação: invisível até atacar.", "size": 1, "emoji": "😈", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo Barbado", "cr": "3", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 13, "hp": 52, "hpFormula": "8d8+16", "speedM": 9, "attrs": {"FOR": 16, "DES": 15, "CON": 15, "INT": 9, "SAB": 11, "CAR": 14}, "attacks": [{"name": "Barba", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "veneno: SAB CD 12"}, {"name": "Glaive", "bonus": 5, "dmgFormula": "1d10+3", "dmgType": "cortante", "rangeM": 3, "props": "2 ataques"}], "traits": [["Resistência mágica", "Vantagem contra magias."]], "desc": "Vantagem contra magias.", "size": 1, "emoji": "🧔", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo Espinhoso", "cr": "2", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 13, "hp": 22, "hpFormula": "5d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 15, "CON": 12, "INT": 11, "SAB": 12, "CAR": 14}, "attacks": [{"name": "Garras", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Espinho de cauda", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 6, "props": "+1d6 fogo"}], "traits": [["Espinhos flamejantes", "Arremessa espinhos em chamas."]], "desc": "Arremessa espinhos em chamas.", "size": 1, "emoji": "🌵", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo de Correntes", "cr": "8", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 16, "hp": 85, "hpFormula": "10d8+40", "speedM": 9, "attrs": {"FOR": 18, "DES": 15, "CON": 18, "INT": 11, "SAB": 12, "CAR": 14}, "attacks": [{"name": "Correntes", "bonus": 8, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 3, "props": "2 ataques; agarra"}], "traits": [["Correntes animadas", "Controla correntes a 6 m."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Controla correntes a 6 m.", "size": 2, "emoji": "⛓️", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo de Ossos", "cr": "9", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 19, "hp": 142, "hpFormula": "15d10+60", "speedM": 9, "attrs": {"FOR": 18, "DES": 16, "CON": 18, "INT": 13, "SAB": 14, "CAR": 16}, "attacks": [{"name": "Garras", "bonus": 8, "dmgFormula": "1d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Ferrão", "bonus": 8, "dmgFormula": "2d8+4", "dmgType": "perfurante", "rangeM": 3, "props": "+5d6 veneno"}], "traits": [["Voo", "Deslocamento de voo 12 m."]], "desc": "Deslocamento de voo 12 m.", "size": 2, "emoji": "💀", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo Chifrudo", "cr": "11", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 18, "hp": 178, "hpFormula": "17d10+85", "speedM": 9, "attrs": {"FOR": 22, "DES": 17, "CON": 21, "INT": 12, "SAB": 16, "CAR": 17}, "attacks": [{"name": "Garfo", "bonus": 10, "dmgFormula": "2d8+6", "dmgType": "perfurante", "rangeM": 3, "props": "2 ataques"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "1d8+6", "dmgType": "contundente", "rangeM": 3, "props": "+3d6 fogo"}], "traits": [["Magia inata", "Bola de Fogo, Muralha de Fogo."]], "desc": "Bola de Fogo, Muralha de Fogo.", "size": 2, "emoji": "😈", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Erínia", "cr": "12", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 18, "hp": 153, "hpFormula": "18d8+72", "speedM": 9, "attrs": {"FOR": 18, "DES": 22, "CON": 18, "INT": 14, "SAB": 14, "CAR": 18}, "attacks": [{"name": "Espada longa", "bonus": 8, "dmgFormula": "1d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Arco longo", "bonus": 8, "dmgFormula": "1d8+4", "dmgType": "perfurante", "rangeM": 45, "props": "+ veneno"}], "traits": [["Corda de aprisionar", "Amarra criatura a 18 m."], ["Voo", "Deslocamento de voo 18 m."]], "desc": "Amarra criatura a 18 m.", "size": 2, "emoji": "🪽", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo do Gelo", "cr": "14", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 18, "hp": 180, "hpFormula": "19d10+76", "speedM": 9, "attrs": {"FOR": 21, "DES": 14, "CON": 18, "INT": 18, "SAB": 15, "CAR": 18}, "attacks": [{"name": "Lança", "bonus": 10, "dmgFormula": "2d6+5", "dmgType": "perfurante", "rangeM": 1.5, "props": "+3d6 gélido, 3 ataques"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "3d6+5", "dmgType": "contundente", "rangeM": 3, "props": ""}], "traits": [["Muralha de gelo", "Magia inata."], ["Imune a frio", "Frio não afeta."]], "desc": "Magia inata.", "size": 2, "emoji": "🧊", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Diabo do Fosso (Pit Fiend)", "cr": "20", "type": "diabo", "env": ["inferno", "masmorra"], "ac": 19, "hp": 300, "hpFormula": "24d10+168", "speedM": 9, "attrs": {"FOR": 26, "DES": 14, "CON": 24, "INT": 22, "SAB": 18, "CAR": 24}, "attacks": [{"name": "Mordida", "bonus": 14, "dmgFormula": "4d6+8", "dmgType": "perfurante", "rangeM": 1.5, "props": "+ veneno"}, {"name": "Garras", "bonus": 14, "dmgFormula": "2d8+8", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Cauda", "bonus": 14, "dmgFormula": "3d10+8", "dmgType": "contundente", "rangeM": 3, "props": ""}], "traits": [["Aura de medo", "SAB CD 21 a 6 m."], ["Magia inata", "Bola de Fogo, Muralha de Fogo, Segurar Monstro."], ["Resistência lendária", "3×/dia."]], "desc": "SAB CD 21 a 6 m.", "size": 2, "emoji": "👹", "resist": ["frio"], "immune": ["fogo", "veneno"], "langs": "Infernal, telepatia"}, {"name": "Observador (Beholder)", "cr": "13", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 18, "hp": 180, "hpFormula": "19d10+76", "speedM": 9, "attrs": {"FOR": 10, "DES": 14, "CON": 18, "INT": 17, "SAB": 15, "CAR": 17}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "4d6", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Raios oculares", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 36, "props": "3 raios/turno: enfeitiçar, paralisar, medo, lentidão, necrótico 10d8, telecinese, sono, petrificar, desintegrar, morte"}], "traits": [["Cone antimagia", "Olho central anula magia num cone de 45 m."], ["Voo", "Flutua 6 m."]], "desc": "Olho central anula magia num cone de 45 m.", "size": 2, "emoji": "👁️", "langs": "Subterrâneo"}, {"name": "Devorador de Mentes", "cr": "7", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 15, "hp": 71, "hpFormula": "13d8+13", "speedM": 9, "attrs": {"FOR": 11, "DES": 12, "CON": 12, "INT": 19, "SAB": 17, "CAR": 17}, "attacks": [{"name": "Tentáculos", "bonus": 7, "dmgFormula": "2d10+4", "dmgType": "psíquico", "rangeM": 1.5, "props": "agarra; atordoa"}, {"name": "Extrair cérebro", "bonus": 7, "dmgFormula": "10d10", "dmgType": "perfurante", "rangeM": 1.5, "props": "em agarrado incapacitado"}], "traits": [["Explosão mental", "5d8+4 psíquico em cone, INT CD 15 ou atordoado."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "5d8+4 psíquico em cone, INT CD 15 ou atordoado.", "size": 2, "emoji": "🧠", "langs": "Subterrâneo"}, {"name": "Abolete", "cr": "10", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 17, "hp": 135, "hpFormula": "18d10+36", "speedM": 9, "attrs": {"FOR": 21, "DES": 9, "CON": 15, "INT": 18, "SAB": 15, "CAR": 18}, "attacks": [{"name": "Tentáculo", "bonus": 9, "dmgFormula": "2d6+5", "dmgType": "contundente", "rangeM": 3, "props": "3 ataques; doença"}, {"name": "Cauda", "bonus": 9, "dmgFormula": "3d6+5", "dmgType": "contundente", "rangeM": 3, "props": ""}], "traits": [["Muco", "Respira só na água; pele vira membrana."], ["Sondar mente", "Lê desejos de quem vê."]], "desc": "Respira só na água; pele vira membrana.", "size": 2, "emoji": "🐙", "langs": "Subterrâneo"}, {"name": "Chuul", "cr": "4", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 16, "hp": 93, "hpFormula": "11d10+33", "speedM": 9, "attrs": {"FOR": 19, "DES": 10, "CON": 16, "INT": 5, "SAB": 11, "CAR": 5}, "attacks": [{"name": "Pinças", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques; agarra"}, {"name": "Tentáculos", "bonus": 6, "dmgFormula": "1d4+4", "dmgType": "veneno", "rangeM": 1.5, "props": "CON CD 13 ou paralisado"}], "traits": [["Sentir magia", "Percebe magia a 36 m."], ["Anfíbio", "Respira ar e água."]], "desc": "Percebe magia a 36 m.", "size": 2, "emoji": "🦞", "langs": "Subterrâneo"}, {"name": "Boca Gibberante", "cr": "2", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 9, "hp": 67, "hpFormula": "9d8+27", "speedM": 9, "attrs": {"FOR": 10, "DES": 8, "CON": 16, "INT": 3, "SAB": 10, "CAR": 5}, "attacks": [{"name": "Mordidas", "bonus": 2, "dmgFormula": "5d6", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Balbucio", "SAB CD 10 ou comportamento aleatório."], ["Terra aberrante", "Terreno difícil ao redor."]], "desc": "SAB CD 10 ou comportamento aleatório.", "size": 2, "emoji": "👄", "langs": "Subterrâneo"}, {"name": "Espectador", "cr": "3", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 14, "hp": 39, "hpFormula": "6d8+12", "speedM": 9, "attrs": {"FOR": 8, "DES": 14, "CON": 14, "INT": 13, "SAB": 14, "CAR": 11}, "attacks": [{"name": "Mordida", "bonus": 1, "dmgFormula": "1d6-1", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Raios oculares", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 27, "props": "2 raios: confusão, paralisar, medo, ferir"}], "traits": [["Cone antimagia", "Cone de 45 m do olho central."], ["Voo", "Flutua 9 m."]], "desc": "Cone de 45 m do olho central.", "size": 2, "emoji": "👁️", "langs": "Subterrâneo"}, {"name": "Kuo-toa", "cr": "1/4", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 13, "hp": 18, "hpFormula": "4d8", "speedM": 9, "attrs": {"FOR": 13, "DES": 10, "CON": 11, "INT": 11, "SAB": 10, "CAR": 8}, "attacks": [{"name": "Lança", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Rede", "bonus": 3, "dmgFormula": "0", "dmgType": "", "rangeM": 3, "props": "contido"}], "traits": [["Anfíbio", "Respira ar e água."], ["Escorregadio", "Vantagem p/ escapar de agarrão."]], "desc": "Respira ar e água.", "size": 2, "emoji": "🐟", "langs": "Subterrâneo"}, {"name": "Grell", "cr": "3", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 12, "hp": 55, "hpFormula": "10d8+10", "speedM": 9, "attrs": {"FOR": 15, "DES": 14, "CON": 13, "INT": 12, "SAB": 11, "CAR": 11}, "attacks": [{"name": "Bico", "bonus": 4, "dmgFormula": "1d10+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Tentáculos", "bonus": 4, "dmgFormula": "2d6+2", "dmgType": "veneno", "rangeM": 3, "props": "CON CD 11 ou paralisado"}], "traits": [["Voo", "Flutua 9 m."], ["Visão às cegas", "Percebe sem olhos a 18 m."]], "desc": "Flutua 9 m.", "size": 2, "emoji": "🧠", "langs": "Subterrâneo"}, {"name": "Drider", "cr": "6", "type": "aberração", "env": ["subterrâneo", "masmorra", "caverna"], "ac": 19, "hp": 123, "hpFormula": "13d10+52", "speedM": 9, "attrs": {"FOR": 16, "DES": 16, "CON": 18, "INT": 13, "SAB": 14, "CAR": 12}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "+2d6 veneno"}, {"name": "Espada longa", "bonus": 7, "dmgFormula": "1d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Arco longo", "bonus": 7, "dmgFormula": "1d8+4", "dmgType": "perfurante", "rangeM": 45, "props": ""}], "traits": [["Magia inata", "Fogo das Fadas, Escuridão, Dissipar Magia."], ["Escalada de aranha", "Anda por paredes/teto."]], "desc": "Fogo das Fadas, Escuridão, Dissipar Magia.", "size": 2, "emoji": "🕷️", "langs": "Subterrâneo"}, {"name": "Urso Negro", "cr": "1/2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 19, "hpFormula": "3d8+6", "speedM": 12, "attrs": {"FOR": 15, "DES": 10, "CON": 14, "INT": 2, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 3, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 3, "dmgFormula": "2d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐻", "size": 1, "langs": "—"}, {"name": "Urso Marrom", "cr": "1", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 34, "hpFormula": "4d10+12", "speedM": 12, "attrs": {"FOR": 19, "DES": 10, "CON": 16, "INT": 2, "SAB": 13, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "1d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐻", "size": 1, "langs": "—"}, {"name": "Urso Polar", "cr": "2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 42, "hpFormula": "5d10+15", "speedM": 12, "attrs": {"FOR": 20, "DES": 10, "CON": 16, "INT": 2, "SAB": 13, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "1d8+5", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d6+5", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐻‍❄️", "size": 2, "langs": "—"}, {"name": "Leão", "cr": "1", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 26, "hpFormula": "4d8+8", "speedM": 15, "attrs": {"FOR": 17, "DES": 15, "CON": 13, "INT": 3, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": "derruba"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦁", "size": 1, "langs": "—"}, {"name": "Tigre", "cr": "1", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 37, "hpFormula": "5d10+10", "speedM": 12, "attrs": {"FOR": 17, "DES": 15, "CON": 14, "INT": 3, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "1d10+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "cortante", "rangeM": 1.5, "props": "derruba"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐯", "size": 1, "langs": "—"}, {"name": "Javali", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 11, "hpFormula": "2d8+2", "speedM": 12, "attrs": {"FOR": 13, "DES": 11, "CON": 12, "INT": 2, "SAB": 9, "CAR": 5}, "attacks": [{"name": "Presas", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "cortante", "rangeM": 1.5, "props": "investida +1d6"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐗", "size": 1, "langs": "—"}, {"name": "Javali Atroz", "cr": "2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 42, "hpFormula": "5d10+15", "speedM": 12, "attrs": {"FOR": 17, "DES": 10, "CON": 16, "INT": 2, "SAB": 7, "CAR": 5}, "attacks": [{"name": "Presas", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": "investida derruba"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐗", "size": 2, "langs": "—"}, {"name": "Pantera", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 13, "hpFormula": "3d8", "speedM": 15, "attrs": {"FOR": 14, "DES": 15, "CON": 10, "INT": 3, "SAB": 14, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐆", "size": 1, "langs": "—"}, {"name": "Águia Gigante", "cr": "1", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 26, "hpFormula": "4d10+4", "speedM": 12, "attrs": {"FOR": 16, "DES": 17, "CON": 13, "INT": 8, "SAB": 14, "CAR": 10}, "attacks": [{"name": "Bico", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦅", "size": 1, "langs": "—"}, {"name": "Coruja Gigante", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 19, "hpFormula": "3d10+3", "speedM": 6, "attrs": {"FOR": 13, "DES": 15, "CON": 12, "INT": 8, "SAB": 13, "CAR": 10}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "2d6+1", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦉", "size": 1, "langs": "—"}, {"name": "Morcego Gigante", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 22, "hpFormula": "4d10", "speedM": 9, "attrs": {"FOR": 15, "DES": 16, "CON": 11, "INT": 2, "SAB": 12, "CAR": 6}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦇", "size": 1, "langs": "—"}, {"name": "Cobra Constritora Gigante", "cr": "2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 60, "hpFormula": "8d10+16", "speedM": 9, "attrs": {"FOR": 19, "DES": 14, "CON": 12, "INT": 1, "SAB": 10, "CAR": 3}, "attacks": [{"name": "Mordida", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Constrição", "bonus": 6, "dmgFormula": "2d8+4", "dmgType": "contundente", "rangeM": 1.5, "props": "agarra e contido"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐍", "size": 2, "langs": "—"}, {"name": "Crocodilo", "cr": "1/2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 19, "hpFormula": "3d10+3", "speedM": 6, "attrs": {"FOR": 15, "DES": 10, "CON": 13, "INT": 2, "SAB": 10, "CAR": 5}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d10+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "agarra"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐊", "size": 1, "langs": "—"}, {"name": "Tubarão Caçador", "cr": "2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 45, "hpFormula": "6d10+12", "speedM": 9, "attrs": {"FOR": 18, "DES": 13, "CON": 15, "INT": 1, "SAB": 10, "CAR": 4}, "attacks": [{"name": "Mordida", "bonus": 6, "dmgFormula": "2d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "vantagem em ferido"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦈", "size": 2, "langs": "—"}, {"name": "Polvo Gigante", "cr": "1", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 52, "hpFormula": "8d10+8", "speedM": 9, "attrs": {"FOR": 17, "DES": 13, "CON": 13, "INT": 4, "SAB": 10, "CAR": 4}, "attacks": [{"name": "Tentáculos", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "contundente", "rangeM": 4.5, "props": "agarra"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐙", "size": 2, "langs": "—"}, {"name": "Rinoceronte", "cr": "2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 45, "hpFormula": "6d10+12", "speedM": 12, "attrs": {"FOR": 21, "DES": 8, "CON": 15, "INT": 2, "SAB": 12, "CAR": 6}, "attacks": [{"name": "Chifrada", "bonus": 7, "dmgFormula": "2d8+5", "dmgType": "contundente", "rangeM": 1.5, "props": "investida +2d8"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦏", "size": 2, "langs": "—"}, {"name": "Elefante", "cr": "4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 76, "hpFormula": "8d12+24", "speedM": 12, "attrs": {"FOR": 22, "DES": 9, "CON": 17, "INT": 3, "SAB": 11, "CAR": 6}, "attacks": [{"name": "Presas", "bonus": 8, "dmgFormula": "3d8+6", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Pisotear", "bonus": 8, "dmgFormula": "3d10+6", "dmgType": "contundente", "rangeM": 1.5, "props": "em caído"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐘", "size": 2, "langs": "—"}, {"name": "Mamute", "cr": "6", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 126, "hpFormula": "11d12+55", "speedM": 12, "attrs": {"FOR": 24, "DES": 9, "CON": 21, "INT": 3, "SAB": 11, "CAR": 6}, "attacks": [{"name": "Presas", "bonus": 10, "dmgFormula": "3d8+7", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Pisotear", "bonus": 10, "dmgFormula": "4d10+7", "dmgType": "contundente", "rangeM": 1.5, "props": "em caído"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦣", "size": 2, "langs": "—"}, {"name": "Tiranossauro", "cr": "8", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 136, "hpFormula": "13d12+52", "speedM": 15, "attrs": {"FOR": 25, "DES": 10, "CON": 19, "INT": 2, "SAB": 12, "CAR": 9}, "attacks": [{"name": "Mordida", "bonus": 10, "dmgFormula": "4d12+7", "dmgType": "perfurante", "rangeM": 1.5, "props": "agarra"}, {"name": "Cauda", "bonus": 10, "dmgFormula": "3d8+7", "dmgType": "contundente", "rangeM": 3, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦖", "size": 2, "langs": "—"}, {"name": "Velociraptor", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 10, "hpFormula": "2d6+2", "speedM": 12, "attrs": {"FOR": 6, "DES": 15, "CON": 8, "INT": 4, "SAB": 12, "CAR": 6}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦖", "size": 1, "langs": "—"}, {"name": "Cavalo de Guerra", "cr": "1/2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 19, "hpFormula": "3d10+3", "speedM": 18, "attrs": {"FOR": 18, "DES": 12, "CON": 13, "INT": 2, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Cascos", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐴", "size": 1, "langs": "—"}, {"name": "Mastim", "cr": "1/8", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 5, "hpFormula": "1d8+1", "speedM": 12, "attrs": {"FOR": 13, "DES": 14, "CON": 12, "INT": 3, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "perfurante", "rangeM": 1.5, "props": "derruba"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐕", "size": 1, "langs": "—"}, {"name": "Gato", "cr": "0", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 2, "hpFormula": "1d4", "speedM": 12, "attrs": {"FOR": 3, "DES": 15, "CON": 10, "INT": 3, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Garras", "bonus": 0, "dmgFormula": "1", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐱", "size": 1, "langs": "—"}, {"name": "Corvo", "cr": "0", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 1, "hpFormula": "1d4-1", "speedM": 3, "attrs": {"FOR": 2, "DES": 14, "CON": 8, "INT": 2, "SAB": 12, "CAR": 6}, "attacks": [{"name": "Bico", "bonus": 4, "dmgFormula": "1", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐦‍⬛", "size": 1, "langs": "—"}, {"name": "Sapo Gigante", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 11, "hp": 18, "hpFormula": "4d6+4", "speedM": 9, "attrs": {"FOR": 12, "DES": 13, "CON": 11, "INT": 2, "SAB": 10, "CAR": 3}, "attacks": [{"name": "Mordida", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "perfurante", "rangeM": 1.5, "props": "agarra e engole"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐸", "size": 1, "langs": "—"}, {"name": "Vespa Gigante", "cr": "1/2", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 12, "hp": 13, "hpFormula": "3d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 14, "CON": 10, "INT": 1, "SAB": 10, "CAR": 3}, "attacks": [{"name": "Ferrão", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "+3d6 veneno"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🐝", "size": 1, "langs": "—"}, {"name": "Centopeia Gigante", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 4, "hpFormula": "1d6+1", "speedM": 9, "attrs": {"FOR": 5, "DES": 14, "CON": 12, "INT": 1, "SAB": 7, "CAR": 3}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "+3d6 veneno"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🪱", "size": 1, "langs": "—"}, {"name": "Escorpião Gigante", "cr": "3", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 15, "hp": 52, "hpFormula": "7d10+14", "speedM": 12, "attrs": {"FOR": 15, "DES": 13, "CON": 15, "INT": 1, "SAB": 9, "CAR": 3}, "attacks": [{"name": "Garras", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques; agarra"}, {"name": "Ferrão", "bonus": 4, "dmgFormula": "1d10+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "+4d10 veneno"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦂", "size": 2, "langs": "—"}, {"name": "Caranguejo Gigante", "cr": "1/8", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 15, "hp": 13, "hpFormula": "3d6+3", "speedM": 9, "attrs": {"FOR": 13, "DES": 15, "CON": 11, "INT": 1, "SAB": 9, "CAR": 3}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "contundente", "rangeM": 1.5, "props": "agarra"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🦀", "size": 1, "langs": "—"}, {"name": "Aranha Lobo Gigante", "cr": "1/4", "type": "fera", "env": ["floresta", "pântano", "estrada"], "ac": 13, "hp": 11, "hpFormula": "2d8+2", "speedM": 12, "attrs": {"FOR": 12, "DES": 16, "CON": 13, "INT": 3, "SAB": 12, "CAR": 4}, "attacks": [{"name": "Mordida", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "perfurante", "rangeM": 1.5, "props": "+2d6 veneno"}], "traits": [["Instinto", "Faro/percepção aguçados conforme a espécie."]], "desc": "Faro/percepção aguçados conforme a espécie.", "emoji": "🕷️", "size": 1, "langs": "—"}, {"name": "Quimera", "cr": "6", "type": "monstruosidade", "env": ["montanha", "floresta"], "ac": 14, "hp": 114, "hpFormula": "12d10+48", "speedM": 9, "attrs": {"FOR": 19, "DES": 11, "CON": 19, "INT": 3, "SAB": 14, "CAR": 10}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Chifres", "bonus": 7, "dmgFormula": "1d12+4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Sopro de fogo", "bonus": 0, "dmgFormula": "7d8", "dmgType": "fogo", "rangeM": 4.5, "props": "cone; resist. DES CD 15 metade"}], "traits": [["Voo", "Deslocamento de voo 18 m."]], "desc": "Deslocamento de voo 18 m.", "emoji": "🦁", "size": 2}, {"name": "Mantícora", "cr": "3", "type": "monstruosidade", "env": ["montanha", "deserto"], "ac": 14, "hp": 68, "hpFormula": "8d10+24", "speedM": 9, "attrs": {"FOR": 17, "DES": 16, "CON": 17, "INT": 7, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Espinhos da cauda", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 30, "props": "3 espinhos"}], "traits": [["Voo", "Deslocamento de voo 15 m."]], "desc": "Deslocamento de voo 15 m.", "emoji": "🦂", "size": 2}, {"name": "Grifo", "cr": "2", "type": "monstruosidade", "env": ["montanha", "floresta"], "ac": 12, "hp": 59, "hpFormula": "7d10+21", "speedM": 9, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 2, "SAB": 13, "CAR": 8}, "attacks": [{"name": "Bico", "bonus": 6, "dmgFormula": "1d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Voo", "Deslocamento de voo 24 m."]], "desc": "Deslocamento de voo 24 m.", "emoji": "🦅", "size": 2}, {"name": "Hipogrifo", "cr": "1", "type": "monstruosidade", "env": ["montanha", "floresta"], "ac": 11, "hp": 19, "hpFormula": "3d10+3", "speedM": 12, "attrs": {"FOR": 17, "DES": 13, "CON": 13, "INT": 2, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Bico", "bonus": 5, "dmgFormula": "1d4+3", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Voo", "Deslocamento de voo 18 m."]], "desc": "Deslocamento de voo 18 m.", "emoji": "🐴", "size": 2}, {"name": "Pégaso", "cr": "2", "type": "celestial", "env": ["floresta", "montanha"], "ac": 12, "hp": 59, "hpFormula": "7d10+21", "speedM": 18, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 10, "SAB": 15, "CAR": 13}, "attacks": [{"name": "Cascos", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Voo", "Deslocamento de voo 27 m."], ["Entende idiomas", "Compreende Celestial, Comum, Élfico, Silvano."]], "desc": "Deslocamento de voo 27 m.", "emoji": "🦄", "size": 2}, {"name": "Unicórnio", "cr": "5", "type": "celestial", "env": ["floresta"], "ac": 12, "hp": 67, "hpFormula": "9d10+18", "speedM": 15, "attrs": {"FOR": 18, "DES": 14, "CON": 15, "INT": 11, "SAB": 17, "CAR": 16}, "attacks": [{"name": "Cascos", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Chifre", "bonus": 7, "dmgFormula": "1d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "+2d8 radiante na investida"}], "traits": [["Cura", "Toque cura 2d8+2, 3×/dia."], ["Teleporte", "Ele e aliados próximos, 1×/dia."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Toque cura 2d8+2, 3×/dia.", "emoji": "🦄", "size": 2}, {"name": "Harpia", "cr": "1", "type": "monstruosidade", "env": ["montanha", "costa"], "ac": 11, "hp": 38, "hpFormula": "7d8+7", "speedM": 6, "attrs": {"FOR": 12, "DES": 13, "CON": 12, "INT": 7, "SAB": 10, "CAR": 13}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "2d4+1", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Clava", "bonus": 3, "dmgFormula": "1d4+1", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Canção sedutora", "SAB CD 11 ou aproxima-se enfeitiçado."], ["Voo", "Deslocamento de voo 12 m."]], "desc": "SAB CD 11 ou aproxima-se enfeitiçado.", "emoji": "🪶"}, {"name": "Medusa", "cr": "6", "type": "monstruosidade", "env": ["masmorra", "caverna"], "ac": 15, "hp": 127, "hpFormula": "17d8+51", "speedM": 9, "attrs": {"FOR": 10, "DES": 15, "CON": 16, "INT": 12, "SAB": 13, "CAR": 15}, "attacks": [{"name": "Cobra do cabelo", "bonus": 4, "dmgFormula": "1d4+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "+4d6 veneno"}, {"name": "Espada curta", "bonus": 5, "dmgFormula": "1d6+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Arco longo", "bonus": 5, "dmgFormula": "1d8+2", "dmgType": "perfurante", "rangeM": 45, "props": ""}], "traits": [["Olhar petrificante", "CON CD 14 ou começa a virar pedra a 9 m."]], "desc": "CON CD 14 ou começa a virar pedra a 9 m.", "emoji": "🐍"}, {"name": "Basilisco", "cr": "3", "type": "monstruosidade", "env": ["caverna", "deserto"], "ac": 15, "hp": 52, "hpFormula": "8d8+16", "speedM": 6, "attrs": {"FOR": 16, "DES": 8, "CON": 15, "INT": 2, "SAB": 8, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "+2d6 veneno"}], "traits": [["Olhar petrificante", "CON CD 12 ou começa a virar pedra a 9 m."]], "desc": "CON CD 12 ou começa a virar pedra a 9 m.", "emoji": "🦎", "size": 2}, {"name": "Cocatriz", "cr": "1/2", "type": "monstruosidade", "env": ["floresta", "masmorra"], "ac": 11, "hp": 27, "hpFormula": "6d6+6", "speedM": 6, "attrs": {"FOR": 6, "DES": 12, "CON": 12, "INT": 2, "SAB": 13, "CAR": 5}, "attacks": [{"name": "Bico", "bonus": 3, "dmgFormula": "1d4+1", "dmgType": "perfurante", "rangeM": 1.5, "props": "CON CD 11 ou petrifica aos poucos"}], "traits": [["Voo", "Deslocamento de voo 12 m."]], "desc": "Deslocamento de voo 12 m.", "emoji": "🐔"}, {"name": "Hidra", "cr": "8", "type": "monstruosidade", "env": ["pântano", "mar"], "ac": 15, "hp": 172, "hpFormula": "15d12+75", "speedM": 9, "attrs": {"FOR": 20, "DES": 12, "CON": 20, "INT": 2, "SAB": 10, "CAR": 7}, "attacks": [{"name": "Mordida", "bonus": 8, "dmgFormula": "1d10+5", "dmgType": "perfurante", "rangeM": 3, "props": "uma por cabeça (5)"}], "traits": [["Cabeças múltiplas", "Cortar uma faz nascer duas; fogo impede."], ["Reação extra", "Uma reação por cabeça."]], "desc": "Cortar uma faz nascer duas; fogo impede.", "emoji": "🐲", "size": 3}, {"name": "Mímico", "cr": "2", "type": "monstruosidade", "env": ["masmorra", "caverna"], "ac": 12, "hp": 58, "hpFormula": "9d8+18", "speedM": 4.5, "attrs": {"FOR": 17, "DES": 12, "CON": 15, "INT": 5, "SAB": 13, "CAR": 8}, "attacks": [{"name": "Pseudópode", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "contundente", "rangeM": 1.5, "props": "adesivo: agarra"}, {"name": "Mordida", "bonus": 5, "dmgFormula": "1d8+3", "dmgType": "perfurante", "rangeM": 1.5, "props": "+1d8 ácido"}], "traits": [["Forma de objeto", "Disfarçado de baú/porta; imóvel parece objeto."]], "desc": "Disfarçado de baú/porta; imóvel parece objeto.", "emoji": "📦"}, {"name": "Corujurso", "cr": "3", "type": "monstruosidade", "env": ["floresta"], "ac": 13, "hp": 59, "hpFormula": "7d10+21", "speedM": 12, "attrs": {"FOR": 20, "DES": 12, "CON": 17, "INT": 3, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Bico", "bonus": 7, "dmgFormula": "1d10+5", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d8+5", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Faro e visão aguçados", "Vantagem em Percepção."]], "desc": "Vantagem em Percepção.", "emoji": "🦉", "size": 2}, {"name": "Ankheg", "cr": "2", "type": "monstruosidade", "env": ["floresta", "deserto"], "ac": 14, "hp": 39, "hpFormula": "6d10+6", "speedM": 9, "attrs": {"FOR": 17, "DES": 11, "CON": 13, "INT": 1, "SAB": 13, "CAR": 6}, "attacks": [{"name": "Mordida", "bonus": 5, "dmgFormula": "2d6+3", "dmgType": "cortante", "rangeM": 1.5, "props": "+1d6 ácido; agarra"}, {"name": "Jato de ácido", "bonus": 0, "dmgFormula": "3d6", "dmgType": "ácido", "rangeM": 9, "props": "linha; resist. DES CD 13 metade"}], "traits": [["Escavação", "Cava 3 m."]], "desc": "Cava 3 m.", "emoji": "🐜", "size": 2}, {"name": "Bulette", "cr": "5", "type": "monstruosidade", "env": ["deserto", "montanha"], "ac": 17, "hp": 94, "hpFormula": "9d10+45", "speedM": 12, "attrs": {"FOR": 19, "DES": 11, "CON": 21, "INT": 2, "SAB": 10, "CAR": 5}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "4d12+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Salto mortal", "bonus": 0, "dmgFormula": "3d6+4", "dmgType": "contundente", "rangeM": 3, "props": "área; resist. DES CD 14 ou caído"}], "traits": [["Escavação", "Cava 12 m; percebe vibrações."]], "desc": "Cava 12 m; percebe vibrações.", "emoji": "🦈", "size": 2}, {"name": "Fera Deslocadora", "cr": "3", "type": "monstruosidade", "env": ["floresta"], "ac": 13, "hp": 85, "hpFormula": "10d10+30", "speedM": 12, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 6, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Tentáculo", "bonus": 6, "dmgFormula": "1d6+4", "dmgType": "contundente", "rangeM": 3, "props": "+1d8 perfurante; 2 ataques"}], "traits": [["Deslocamento", "Ataques contra ela têm desvantagem até ser acertada."]], "desc": "Ataques contra ela têm desvantagem até ser acertada.", "emoji": "🐆", "size": 2}, {"name": "Ettercap", "cr": "2", "type": "monstruosidade", "env": ["floresta", "caverna"], "ac": 13, "hp": 44, "hpFormula": "8d8+8", "speedM": 9, "attrs": {"FOR": 14, "DES": 15, "CON": 13, "INT": 7, "SAB": 12, "CAR": 8}, "attacks": [{"name": "Mordida", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "perfurante", "rangeM": 1.5, "props": "+1d8 veneno"}, {"name": "Garras", "bonus": 4, "dmgFormula": "2d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Teia", "bonus": 4, "dmgFormula": "0", "dmgType": "", "rangeM": 9, "props": "contido"}], "traits": [["Escalada de aranha", "Anda por paredes/teto."], ["Andar na teia", "Sente vibrações na teia."]], "desc": "Anda por paredes/teto.", "emoji": "🕷️"}, {"name": "Górgona", "cr": "5", "type": "monstruosidade", "env": ["montanha", "floresta"], "ac": 19, "hp": 114, "hpFormula": "12d10+48", "speedM": 12, "attrs": {"FOR": 20, "DES": 11, "CON": 18, "INT": 2, "SAB": 12, "CAR": 7}, "attacks": [{"name": "Chifrada", "bonus": 8, "dmgFormula": "2d12+5", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Pisotear", "bonus": 8, "dmgFormula": "2d10+5", "dmgType": "contundente", "rangeM": 1.5, "props": "em caído"}, {"name": "Sopro petrificante", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 9, "props": "cone; resist. CON CD 13 ou petrifica aos poucos"}], "traits": [["Investida", "Chifrada após 6 m derruba."]], "desc": "Chifrada após 6 m derruba.", "emoji": "🐂", "size": 2}, {"name": "Wyvern", "cr": "6", "type": "dragão", "env": ["montanha", "floresta"], "ac": 13, "hp": 110, "hpFormula": "13d10+39", "speedM": 6, "attrs": {"FOR": 19, "DES": 10, "CON": 16, "INT": 5, "SAB": 12, "CAR": 6}, "attacks": [{"name": "Mordida", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}, {"name": "Garras", "bonus": 7, "dmgFormula": "2d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Ferrão", "bonus": 7, "dmgFormula": "2d6+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "+7d6 veneno"}], "traits": [["Voo", "Deslocamento de voo 24 m."]], "desc": "Deslocamento de voo 24 m.", "emoji": "🐉", "size": 2}, {"name": "Minotauro (monstro)", "cr": "3", "type": "monstruosidade", "env": ["masmorra", "caverna"], "ac": 14, "hp": 76, "hpFormula": "9d10+27", "speedM": 12, "attrs": {"FOR": 18, "DES": 11, "CON": 16, "INT": 6, "SAB": 16, "CAR": 9}, "attacks": [{"name": "Machado grande", "bonus": 6, "dmgFormula": "2d12+4", "dmgType": "cortante", "rangeM": 1.5, "props": ""}, {"name": "Chifrada", "bonus": 6, "dmgFormula": "2d8+4", "dmgType": "perfurante", "rangeM": 1.5, "props": "investida empurra"}], "traits": [["Memória labiríntica", "Nunca se perde."], ["Faro aguçado", "Vantagem em Percepção por olfato."]], "desc": "Nunca se perde.", "emoji": "🐂", "size": 2}, {"name": "Centauro (monstro)", "cr": "2", "type": "monstruosidade", "env": ["floresta", "planície"], "ac": 12, "hp": 45, "hpFormula": "6d10+12", "speedM": 15, "attrs": {"FOR": 18, "DES": 14, "CON": 14, "INT": 9, "SAB": 13, "CAR": 11}, "attacks": [{"name": "Pique", "bonus": 6, "dmgFormula": "1d10+4", "dmgType": "perfurante", "rangeM": 3, "props": ""}, {"name": "Cascos", "bonus": 6, "dmgFormula": "2d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Arco longo", "bonus": 4, "dmgFormula": "1d8+2", "dmgType": "perfurante", "rangeM": 45, "props": ""}], "traits": [["Investida", "Pique após 9 m causa +3d6."]], "desc": "Pique após 9 m causa +3d6.", "emoji": "🐎", "size": 2}, {"name": "Esfinge (Ginoesfinge)", "cr": "11", "type": "monstruosidade", "env": ["deserto", "montanha"], "ac": 17, "hp": 136, "hpFormula": "16d10+48", "speedM": 12, "attrs": {"FOR": 18, "DES": 15, "CON": 16, "INT": 18, "SAB": 18, "CAR": 18}, "attacks": [{"name": "Garras", "bonus": 8, "dmgFormula": "2d8+4", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Magia inata", "Dissipar Magia, Remover Maldição, Banimento."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Dissipar Magia, Remover Maldição, Banimento.", "emoji": "🦁", "size": 2}, {"name": "Elemental do Ar", "cr": "5", "type": "elemental", "env": ["céu", "montanha"], "ac": 15, "hp": 90, "hpFormula": "12d10+24", "speedM": 9, "attrs": {"FOR": 14, "DES": 20, "CON": 14, "INT": 6, "SAB": 10, "CAR": 6}, "attacks": [{"name": "Pancada", "bonus": 8, "dmgFormula": "2d8+5", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Forma de ar", "Atravessa frestas; voo 27 m."], ["Redemoinho", "Forma de tornado que arremessa."]], "desc": "Atravessa frestas; voo 27 m.", "emoji": "🌪️", "size": 2, "resist": ["elétrico", "trovejante"], "immune": ["veneno"]}, {"name": "Elemental da Terra", "cr": "5", "type": "elemental", "env": ["caverna", "montanha"], "ac": 17, "hp": 126, "hpFormula": "12d10+60", "speedM": 9, "attrs": {"FOR": 20, "DES": 8, "CON": 20, "INT": 5, "SAB": 10, "CAR": 5}, "attacks": [{"name": "Pancada", "bonus": 8, "dmgFormula": "2d8+5", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Escavação", "Cava 9 m sem perturbar a terra."], ["Cerco", "Dano dobrado em objetos/estruturas."]], "desc": "Cava 9 m sem perturbar a terra.", "emoji": "🪨", "size": 2, "immune": ["veneno"]}, {"name": "Elemental do Fogo", "cr": "5", "type": "elemental", "env": ["masmorra", "vulcão"], "ac": 13, "hp": 102, "hpFormula": "12d10+36", "speedM": 15, "attrs": {"FOR": 10, "DES": 17, "CON": 16, "INT": 6, "SAB": 10, "CAR": 7}, "attacks": [{"name": "Toque", "bonus": 6, "dmgFormula": "2d6+3", "dmgType": "fogo", "rangeM": 1.5, "props": "2 ataques; incendeia"}], "traits": [["Forma de fogo", "Atravessa frestas; ilumina 9 m."], ["Incendiar", "Quem toca pega fogo."]], "desc": "Atravessa frestas; ilumina 9 m.", "emoji": "🔥", "size": 2, "immune": ["fogo", "veneno"]}, {"name": "Elemental da Água", "cr": "5", "type": "elemental", "env": ["mar", "rio", "pântano"], "ac": 14, "hp": 114, "hpFormula": "12d10+48", "speedM": 9, "attrs": {"FOR": 18, "DES": 14, "CON": 18, "INT": 5, "SAB": 10, "CAR": 8}, "attacks": [{"name": "Pancada", "bonus": 7, "dmgFormula": "2d8+4", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Forma de água", "Atravessa frestas; natação 27 m."], ["Afogar", "Agarra e afoga dentro do corpo."]], "desc": "Atravessa frestas; natação 27 m.", "emoji": "💧", "size": 2, "resist": ["ácido"], "immune": ["veneno"]}, {"name": "Mephit de Lama", "cr": "1/4", "type": "elemental", "env": ["pântano"], "ac": 11, "hp": 27, "hpFormula": "6d6+6", "speedM": 6, "attrs": {"FOR": 8, "DES": 12, "CON": 12, "INT": 9, "SAB": 11, "CAR": 10}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "1d4+1", "dmgType": "cortante", "rangeM": 1.5, "props": "+1d6 veneno"}, {"name": "Sopro de lama", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 4.5, "props": "cone; resist. DES CD 11 ou contido"}], "traits": [["Explosão da morte", "Lama em área ao morrer."]], "desc": "Lama em área ao morrer.", "emoji": "🟤", "size": 1}, {"name": "Mephit de Fumaça", "cr": "1/4", "type": "elemental", "env": ["masmorra"], "ac": 12, "hp": 22, "hpFormula": "5d6+5", "speedM": 9, "attrs": {"FOR": 8, "DES": 14, "CON": 12, "INT": 11, "SAB": 10, "CAR": 10}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "1d4+2", "dmgType": "cortante", "rangeM": 1.5, "props": "+1d4 fogo"}], "traits": [["Dança cegante", "Nuvem de fumaça 1×/dia."]], "desc": "Nuvem de fumaça 1×/dia.", "emoji": "💨", "size": 1, "immune": ["fogo", "veneno"]}, {"name": "Gênio (Djinni)", "cr": "11", "type": "elemental", "env": ["céu", "deserto"], "ac": 17, "hp": 161, "hpFormula": "19d10+57", "speedM": 9, "attrs": {"FOR": 21, "DES": 15, "CON": 22, "INT": 15, "SAB": 17, "CAR": 20}, "attacks": [{"name": "Cimitarra", "bonus": 9, "dmgFormula": "2d6+5", "dmgType": "cortante", "rangeM": 1.5, "props": "+3d6 elétrico; 3 ataques"}], "traits": [["Magia inata", "Criar Alimentos e Água, Detectar Magia, Forma Gasosa, Invisibilidade, Muralha de Vento."], ["Voo", "Deslocamento de voo 27 m."]], "desc": "Criar Alimentos e Água, Detectar Magia, Forma Gasosa, Invisibilidade, Muralha de Vento.", "emoji": "🧞", "size": 2, "immune": ["elétrico", "trovejante"]}, {"name": "Efreeti", "cr": "11", "type": "elemental", "env": ["vulcão", "deserto"], "ac": 17, "hp": 200, "hpFormula": "16d10+112", "speedM": 12, "attrs": {"FOR": 22, "DES": 12, "CON": 24, "INT": 16, "SAB": 15, "CAR": 18}, "attacks": [{"name": "Cimitarra", "bonus": 10, "dmgFormula": "2d6+6", "dmgType": "cortante", "rangeM": 1.5, "props": "+3d6 fogo; 2 ataques"}], "traits": [["Magia inata", "Mãos Flamejantes, Bola de Fogo, Muralha de Fogo, Forma Gasosa."]], "desc": "Mãos Flamejantes, Bola de Fogo, Muralha de Fogo, Forma Gasosa.", "emoji": "🔥", "size": 2, "immune": ["fogo"]}, {"name": "Dríade", "cr": "1", "type": "fada", "env": ["floresta"], "ac": 11, "hp": 22, "hpFormula": "5d8", "speedM": 9, "attrs": {"FOR": 10, "DES": 12, "CON": 11, "INT": 14, "SAB": 15, "CAR": 18}, "attacks": [{"name": "Clava", "bonus": 2, "dmgFormula": "1d4", "dmgType": "contundente", "rangeM": 1.5, "props": ""}], "traits": [["Magia inata", "Enfeitiçar Pessoa, Passos sem Pegadas, Crescer Plantas."], ["Passo de árvore", "Teleporta entre árvores."]], "desc": "Enfeitiçar Pessoa, Passos sem Pegadas, Crescer Plantas.", "emoji": "🌳"}, {"name": "Sátiro (monstro)", "cr": "1/2", "type": "fada", "env": ["floresta"], "ac": 14, "hp": 31, "hpFormula": "7d8", "speedM": 12, "attrs": {"FOR": 12, "DES": 16, "CON": 11, "INT": 12, "SAB": 10, "CAR": 14}, "attacks": [{"name": "Chifrada", "bonus": 3, "dmgFormula": "2d4+1", "dmgType": "contundente", "rangeM": 1.5, "props": ""}, {"name": "Arco curto", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "perfurante", "rangeM": 24, "props": ""}], "traits": [["Resistência mágica", "Vantagem contra magias."], ["Flauta", "Melodias que enfeitiçam/amedrontam/adormecem."]], "desc": "Vantagem contra magias.", "emoji": "🐐"}, {"name": "Pixie", "cr": "1/4", "type": "fada", "env": ["floresta"], "ac": 15, "hp": 1, "hpFormula": "1d4-1", "speedM": 9, "attrs": {"FOR": 2, "DES": 20, "CON": 8, "INT": 10, "SAB": 14, "CAR": 15}, "attacks": [{"name": "Adaga", "bonus": 7, "dmgFormula": "1", "dmgType": "perfurante", "rangeM": 1.5, "props": ""}], "traits": [["Invisibilidade superior", "Invisível mesmo atacando."], ["Magia inata", "Confusão, Dissipar Magia, Invisibilidade, Polimorfia, Sono."]], "desc": "Invisível mesmo atacando.", "emoji": "🧚", "size": 1}, {"name": "Sprite", "cr": "1/4", "type": "fada", "env": ["floresta"], "ac": 15, "hp": 2, "hpFormula": "1d4", "speedM": 6, "attrs": {"FOR": 3, "DES": 18, "CON": 10, "INT": 14, "SAB": 13, "CAR": 11}, "attacks": [{"name": "Arco curto", "bonus": 6, "dmgFormula": "1", "dmgType": "perfurante", "rangeM": 12, "props": "veneno: CON CD 10 ou envenenado/inconsciente"}], "traits": [["Invisibilidade", "Ação: invisível até atacar."], ["Coração revelado", "Toque revela alinhamento/emoções."]], "desc": "Ação: invisível até atacar.", "emoji": "🧚", "size": 1}, {"name": "Anjo Deva", "cr": "10", "type": "celestial", "env": ["templo", "céu"], "ac": 17, "hp": 136, "hpFormula": "16d8+64", "speedM": 9, "attrs": {"FOR": 18, "DES": 18, "CON": 18, "INT": 17, "SAB": 20, "CAR": 20}, "attacks": [{"name": "Maça", "bonus": 8, "dmgFormula": "1d6+4", "dmgType": "contundente", "rangeM": 1.5, "props": "+4d8 radiante; 2 ataques"}], "traits": [["Magia inata", "Detectar o Bem e o Mal, Revivificar, Comunhão."], ["Voo", "Deslocamento de voo 27 m."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Detectar o Bem e o Mal, Revivificar, Comunhão.", "emoji": "👼", "resist": ["radiante"]}, {"name": "Planetar", "cr": "16", "type": "celestial", "env": ["céu", "templo"], "ac": 19, "hp": 200, "hpFormula": "16d10+112", "speedM": 12, "attrs": {"FOR": 24, "DES": 20, "CON": 24, "INT": 19, "SAB": 22, "CAR": 25}, "attacks": [{"name": "Espada grande", "bonus": 12, "dmgFormula": "4d6+7", "dmgType": "cortante", "rangeM": 1.5, "props": "+5d8 radiante; 2 ataques"}], "traits": [["Magia inata", "Coluna de Chamas, Dissipar o Bem e o Mal, Curar Ferimentos em Massa."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Coluna de Chamas, Dissipar o Bem e o Mal, Curar Ferimentos em Massa.", "emoji": "👼", "size": 2, "resist": ["radiante"]}, {"name": "Golem de Carne", "cr": "9", "type": "constructo", "env": ["masmorra", "torre"], "ac": 9, "hp": 93, "hpFormula": "11d8+44", "speedM": 9, "attrs": {"FOR": 19, "DES": 9, "CON": 18, "INT": 6, "SAB": 10, "CAR": 5}, "attacks": [{"name": "Pancada", "bonus": 7, "dmgFormula": "2d8+4", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Absorver relâmpago", "Elétrico cura em vez de ferir."], ["Fúria", "Pode sair do controle com poucos PV."]], "desc": "Elétrico cura em vez de ferir.", "emoji": "🧟", "size": 2, "immune": ["elétrico", "veneno"]}, {"name": "Golem de Pedra", "cr": "10", "type": "constructo", "env": ["masmorra", "castelo"], "ac": 17, "hp": 178, "hpFormula": "17d10+85", "speedM": 9, "attrs": {"FOR": 22, "DES": 9, "CON": 20, "INT": 3, "SAB": 11, "CAR": 1}, "attacks": [{"name": "Pancada", "bonus": 10, "dmgFormula": "3d8+6", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Lentidão", "Gás que desacelera (SAB CD 17)."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Gás que desacelera (SAB CD 17).", "emoji": "🗿", "size": 2, "immune": ["veneno"]}, {"name": "Golem de Ferro", "cr": "16", "type": "constructo", "env": ["masmorra", "castelo"], "ac": 20, "hp": 210, "hpFormula": "20d10+100", "speedM": 9, "attrs": {"FOR": 24, "DES": 9, "CON": 20, "INT": 3, "SAB": 11, "CAR": 1}, "attacks": [{"name": "Espada", "bonus": 13, "dmgFormula": "3d10+7", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Sopro venenoso", "bonus": 0, "dmgFormula": "10d8", "dmgType": "veneno", "rangeM": 4.5, "props": "cone; resist. CON CD 19 metade"}], "traits": [["Absorver fogo", "Fogo cura em vez de ferir."], ["Resistência mágica", "Vantagem contra magias."]], "desc": "Fogo cura em vez de ferir.", "emoji": "🤖", "size": 2, "immune": ["fogo", "veneno"]}, {"name": "Armadura Animada", "cr": "1", "type": "constructo", "env": ["castelo", "masmorra"], "ac": 18, "hp": 33, "hpFormula": "6d8+6", "speedM": 7.5, "attrs": {"FOR": 14, "DES": 11, "CON": 13, "INT": 1, "SAB": 3, "CAR": 1}, "attacks": [{"name": "Pancada", "bonus": 4, "dmgFormula": "1d6+2", "dmgType": "contundente", "rangeM": 1.5, "props": "2 ataques"}], "traits": [["Antimagia suscetível", "Incapacitada em campo antimagia."]], "desc": "Incapacitada em campo antimagia.", "emoji": "🛡️", "immune": ["veneno"]}, {"name": "Espada Voadora", "cr": "1/4", "type": "constructo", "env": ["masmorra", "torre"], "ac": 17, "hp": 17, "hpFormula": "5d6", "speedM": 15, "attrs": {"FOR": 12, "DES": 15, "CON": 11, "INT": 1, "SAB": 5, "CAR": 1}, "attacks": [{"name": "Espada longa", "bonus": 3, "dmgFormula": "1d8+1", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Antimagia suscetível", "Incapacitada em campo antimagia."]], "desc": "Incapacitada em campo antimagia.", "emoji": "🗡️", "immune": ["veneno"]}, {"name": "Espantalho", "cr": "1", "type": "constructo", "env": ["vila", "floresta"], "ac": 11, "hp": 36, "hpFormula": "8d8", "speedM": 9, "attrs": {"FOR": 11, "DES": 13, "CON": 16, "INT": 10, "SAB": 10, "CAR": 13}, "attacks": [{"name": "Garras", "bonus": 3, "dmgFormula": "2d4+1", "dmgType": "cortante", "rangeM": 1.5, "props": "2 ataques"}, {"name": "Olhar aterrorizante", "bonus": 0, "dmgFormula": "0", "dmgType": "", "rangeM": 9, "props": "resist. SAB CD 11 ou amedrontado"}], "traits": [["Vulnerável a fogo", "Fogo dobrado."]], "desc": "Fogo dobrado.", "emoji": "🎃", "vuln": ["fogo"], "immune": ["veneno"]}, {"name": "Ente (Treant)", "cr": "9", "type": "planta", "env": ["floresta"], "ac": 16, "hp": 138, "hpFormula": "12d12+60", "speedM": 9, "attrs": {"FOR": 23, "DES": 8, "CON": 21, "INT": 12, "SAB": 16, "CAR": 12}, "attacks": [{"name": "Pancada", "bonus": 10, "dmgFormula": "3d6+6", "dmgType": "contundente", "rangeM": 3, "props": "2 ataques"}, {"name": "Pedra", "bonus": 10, "dmgFormula": "4d10+6", "dmgType": "contundente", "rangeM": 18, "props": ""}], "traits": [["Animar árvores", "Acorda até 2 árvores."], ["Vulnerável a fogo", "Fogo dobrado."]], "desc": "Acorda até 2 árvores.", "emoji": "🌳", "size": 3, "vuln": ["fogo"]}, {"name": "Arbusto Despertado", "cr": "0", "type": "planta", "env": ["floresta"], "ac": 9, "hp": 10, "hpFormula": "3d6", "speedM": 6, "attrs": {"FOR": 3, "DES": 11, "CON": 11, "INT": 10, "SAB": 10, "CAR": 6}, "attacks": [{"name": "Garras", "bonus": 1, "dmgFormula": "1d4-1", "dmgType": "cortante", "rangeM": 1.5, "props": ""}], "traits": [["Folhas falsas", "Parece arbusto comum."]], "desc": "Parece arbusto comum.", "emoji": "🌿", "vuln": ["fogo"]}, {"name": "Árvore Despertada", "cr": "2", "type": "planta", "env": ["floresta"], "ac": 13, "hp": 59, "hpFormula": "7d12+14", "speedM": 6, "attrs": {"FOR": 19, "DES": 6, "CON": 15, "INT": 10, "SAB": 10, "CAR": 7}, "attacks": [{"name": "Pancada", "bonus": 6, "dmgFormula": "3d6+4", "dmgType": "contundente", "rangeM": 3, "props": ""}], "traits": [["Folhas falsas", "Parece árvore comum."]], "desc": "Parece árvore comum.", "emoji": "🌳", "size": 3, "vuln": ["fogo"]}, {"name": "Fungo Violeta", "cr": "1/4", "type": "planta", "env": ["caverna", "subterrâneo"], "ac": 5, "hp": 18, "hpFormula": "4d8", "speedM": 1.5, "attrs": {"FOR": 3, "DES": 1, "CON": 10, "INT": 1, "SAB": 3, "CAR": 1}, "attacks": [{"name": "Tentáculo apodrecedor", "bonus": 2, "dmgFormula": "1d8", "dmgType": "necrótico", "rangeM": 3, "props": "2 ataques"}], "traits": [["Folhas falsas", "Parece fungo comum."]], "desc": "Parece fungo comum.", "emoji": "🍄"}, {"name": "Cubo Gelatinoso", "cr": "2", "type": "limo", "env": ["masmorra"], "ac": 6, "hp": 84, "hpFormula": "8d10+40", "speedM": 4.5, "attrs": {"FOR": 14, "DES": 3, "CON": 20, "INT": 1, "SAB": 6, "CAR": 1}, "attacks": [{"name": "Pseudópode", "bonus": 4, "dmgFormula": "3d6", "dmgType": "ácido", "rangeM": 1.5, "props": ""}, {"name": "Engolir", "bonus": 0, "dmgFormula": "6d6", "dmgType": "ácido", "rangeM": 1.5, "props": "dentro do cubo"}], "traits": [["Transparente", "Difícil de ver parado."], ["Engolir", "Atravessa e engole criaturas."]], "desc": "Difícil de ver parado.", "emoji": "🧊", "size": 2, "immune": ["ácido"]}, {"name": "Limo Cinzento", "cr": "1/2", "type": "limo", "env": ["masmorra", "caverna"], "ac": 8, "hp": 22, "hpFormula": "3d8+9", "speedM": 3, "attrs": {"FOR": 12, "DES": 6, "CON": 16, "INT": 1, "SAB": 6, "CAR": 2}, "attacks": [{"name": "Pseudópode", "bonus": 3, "dmgFormula": "1d6+1", "dmgType": "contundente", "rangeM": 1.5, "props": "+2d6 ácido; corrói metal"}], "traits": [["Corrosão", "Dano em armas/armaduras de metal."]], "desc": "Dano em armas/armaduras de metal.", "emoji": "🫠", "resist": ["ácido", "fogo", "gélido"]}, {"name": "Pudim Negro", "cr": "4", "type": "limo", "env": ["masmorra"], "ac": 7, "hp": 85, "hpFormula": "10d10+30", "speedM": 6, "attrs": {"FOR": 16, "DES": 5, "CON": 16, "INT": 1, "SAB": 6, "CAR": 1}, "attacks": [{"name": "Pseudópode", "bonus": 5, "dmgFormula": "1d6+3", "dmgType": "contundente", "rangeM": 1.5, "props": "+4d8 ácido"}], "traits": [["Dividir", "Cortante/elétrico divide em dois."], ["Corrosão", "Corrói metal e madeira."]], "desc": "Cortante/elétrico divide em dois.", "emoji": "⚫", "size": 2, "immune": ["ácido", "frio", "elétrico"]}, {"name": "Ocre Gelatinoso", "cr": "2", "type": "limo", "env": ["masmorra"], "ac": 8, "hp": 45, "hpFormula": "6d10+12", "speedM": 3, "attrs": {"FOR": 15, "DES": 6, "CON": 14, "INT": 2, "SAB": 6, "CAR": 1}, "attacks": [{"name": "Pseudópode", "bonus": 4, "dmgFormula": "2d6+2", "dmgType": "contundente", "rangeM": 1.5, "props": "+1d6 ácido"}], "traits": [["Dividir", "Cortante/elétrico divide em dois."]], "desc": "Cortante/elétrico divide em dois.", "emoji": "🟠", "size": 2, "immune": ["ácido", "elétrico"]}]);
function crNum(cr){if(cr==='1/8')return .125;if(cr==='1/4')return .25;
  if(cr==='1/2')return .5;return +cr||0}
function monsterProf(m){const n=crNum(m.cr);
  return n>=29?9:n>=25?8:n>=21?7:n>=17?6:n>=13?5:n>=9?4:n>=5?3:2}
function normalizeMonster(m){const meta=OLD_MONSTER_META[m.name]||{};
  for(const k of['type','env','emoji','hpFormula','senses','langs','traits',
    'resist','immune','vuln','spells','size'])
    if(m[k]===undefined&&meta[k]!==undefined)m[k]=meta[k];
  m.type=m.type||'monstruosidade';m.env=m.env||['masmorra'];
  m.emoji=m.emoji||TYPE_EMOJI[m.type]||'👹';
  m.color=m.color||TYPE_COLOR[m.type]||'#8b5cf6';
  m.hpFormula=m.hpFormula||(m.hp+'');m.senses=m.senses||
    (['morto-vivo','demônio','diabo','aberração','dragão'].includes(m.type)
      ?'visão no escuro 18 m':'—');
  m.langs=m.langs||(m.type==='fera'?'—':'Comum');
  m.traits=m.traits||[[ 'Traço',m.desc||'']];
  m.resist=m.resist||[];m.immune=m.immune||[];m.vuln=m.vuln||[];
  m.spells=m.spells||[];m.xp=CR_XP[m.cr]||0;return m}
const BEAST_ENV={'Urso Polar':['ártico','montanha'],'Leão':['planície','deserto'],
 'Morcego Gigante':['caverna','masmorra'],'Cobra Constritora Gigante':['pântano','floresta'],
 'Crocodilo':['pântano','rio'],'Tubarão Caçador':['mar'],'Polvo Gigante':['mar'],
 'Rinoceronte':['planície'],'Elefante':['planície','floresta'],
 'Mamute':['ártico','planície'],'Tiranossauro':['floresta','planície'],
 'Velociraptor':['floresta','planície'],'Cavalo de Guerra':['planície','vila'],
 'Mastim':['vila','cidade'],'Gato':['vila','cidade','taverna'],
 'Corvo':['floresta','vila'],'Sapo Gigante':['pântano'],
 'Centopeia Gigante':['caverna','masmorra'],'Escorpião Gigante':['deserto'],
 'Caranguejo Gigante':['mar','costa'],'Aranha Lobo Gigante':['floresta','caverna'],
 'Águia Gigante':['montanha'],'Pantera':['floresta','montanha']};
COMPENDIUM_MONSTERS.forEach(m=>{if(BEAST_ENV[m.name])m.env=BEAST_ENV[m.name]});
COMPENDIUM_MONSTERS.push(
 {name:'Pirata',cr:'1/2',type:'humanoide',env:['navio','mar','costa'],ac:12,hp:16,
  hpFormula:'3d8+3',speedM:9,emoji:'🏴‍☠️',
  attrs:{FOR:12,DES:14,CON:12,INT:10,SAB:10,CAR:11},
  attacks:[{name:'Cimitarra',bonus:4,dmgFormula:'1d6+2',dmgType:'cortante',rangeM:1.5},
   {name:'Pistola de pederneira',bonus:4,dmgFormula:'1d10+2',dmgType:'perfurante',rangeM:12,props:'recarga'}],
  traits:[['Pé de marinheiro','Vantagem p/ manter equilíbrio no convés.']],
  desc:'Saqueador dos mares; luta melhor em bando e com rum.'},
 {name:'Marinheiro',cr:'1/8',type:'humanoide',env:['navio','mar','vila'],ac:11,hp:11,
  hpFormula:'2d8+2',speedM:9,emoji:'⚓',
  attrs:{FOR:12,DES:12,CON:12,INT:10,SAB:11,CAR:10},
  attacks:[{name:'Clava',bonus:3,dmgFormula:'1d4+1',dmgType:'contundente',rangeM:1.5},
   {name:'Adaga',bonus:3,dmgFormula:'1d4+1',dmgType:'perfurante',rangeM:6}],
  traits:[['Pé de marinheiro','Conhece cordas, nós e o humor do mar.']],
  desc:'Tripulante comum; defende o navio com o que tiver na mão.'});
COMPENDIUM_MONSTERS.forEach(normalizeMonster);
// ============================================================
// ETAPA 6 — MONSTROS QUE FALTAVAM (Livro dos Monstros, valores
// do livro): Urso-coruja (a espécie-irmã "Corujurso" já existia
// com os mesmos valores; esta entra com o nome do plano),
// Lobisomem e Gárgula. Retratos em tokens/monstros/ ligados no
// TOKEN_ART (js/01).
// ============================================================
[
 {name:'Urso-coruja',cr:'3',type:'monstruosidade',env:['floresta','caverna'],
  ac:13,hp:59,hpFormula:'7d10+21',speedM:12,emoji:'🦉',size:2,
  attrs:{FOR:20,DES:12,CON:17,INT:3,SAB:12,CAR:7},
  senses:'visão no escuro 18 m',langs:'—',
  attacks:[{name:'Bico',bonus:7,dmgFormula:'1d10+5',dmgType:'perfurante',rangeM:1.5},
   {name:'Garras',bonus:7,dmgFormula:'2d8+5',dmgType:'cortante',rangeM:1.5}],
  traits:[['Faro e visão aguçados','Vantagem em Percepção (olfato e visão).']],
  desc:'Híbrido de urso e coruja gigante; territorial e faminto.'},
 {name:'Lobisomem',cr:'3',type:'humanoide',env:['floresta','vila'],
  ac:12,hp:58,hpFormula:'9d8+18',speedM:9,emoji:'🐺',size:1,
  attrs:{FOR:15,DES:13,CON:14,INT:10,SAB:11,CAR:10},
  senses:'percepção passiva 14',langs:'Comum',
  attacks:[{name:'Mordida',bonus:4,dmgFormula:'1d8+2',dmgType:'perfurante',rangeM:1.5,props:'maldição da licantropia (mestre conduz)'},
   {name:'Garras',bonus:4,dmgFormula:'2d4+2',dmgType:'cortante',rangeM:1.5},
   {name:'Lança',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:1.5,props:'forma humanoide'}],
  traits:[['Muda-forma','Alterna entre humanoide, lobo e híbrido.'],
   ['Faro e audição aguçados','Vantagem em Percepção (olfato e audição).'],
   ['Imunidade de licantropo','Imune a dano contundente/perfurante/cortante de armas não-mágicas que não sejam de prata (traço do livro; o motor de dano não distingue o material da arma — mestre confere).']],
  desc:'Licantropo em forma híbrida: mordida e garras; a mordida pode passar a maldição.'},
 {name:'Gárgula',cr:'2',type:'elemental',env:['masmorra','castelo','cidade'],
  ac:15,hp:52,hpFormula:'7d8+21',speedM:9,emoji:'🗿',size:1,
  attrs:{FOR:15,DES:11,CON:16,INT:6,SAB:11,CAR:7},
  senses:'visão no escuro 18 m',langs:'Terran',
  attacks:[{name:'Mordida',bonus:4,dmgFormula:'1d6+2',dmgType:'perfurante',rangeM:1.5},
   {name:'Garras',bonus:4,dmgFormula:'1d6+2',dmgType:'cortante',rangeM:1.5}],
  traits:[['Falsa aparência','Parada, é indistinguível de uma estátua.'],
   ['Resistência de pedra','Resiste a dano físico de armas não-mágicas (exceto adamantina).']],
  resist:['contundente','perfurante','cortante'],immune:['veneno'],
  desc:'Guardiã de pedra que finge ser estátua até a presa passar.'}
].forEach(m=>{COMPENDIUM_MONSTERS.push(normalizeMonster(m))});
// ============================================================
// ETAPA 6 — CADASTRO DE MULTIATAQUE (Livro dos Monstros).
// Sequências por espécie usando os ataques que a ficha JÁ TEM;
// multiattackSequenceFor (js/03) lê m.multiattackData ANTES do
// parser de texto. O personalizado do mestre (anim6) continua
// com precedência na ficha. Dragões Adulto/Ancião: Mordida +
// 2× Garras (regra de todos os dragões verdadeiros dessas
// idades no livro).
// ============================================================
const MONSTER_MULTIATTACK={
 'Troll':[['Mordida',1],['Garras',2]],
 'Hidra':[['Mordida',5]],
 'Mantícora':[['Mordida',1],['Garras',2]],
 'Quimera':[['Mordida',1],['Chifres',1],['Garras',1]],
 'Ettin':[['Machado de batalha',1],['Estrela da manhã',1]],
 'Oni':[['Glaive',2]],
 'Gigante da Colina':[['Clava grande',2]],
 'Gigante de Pedra':[['Clava grande',2]],
 'Gigante do Gelo':[['Machado grande',2]],
 'Gigante do Fogo':[['Espada grande',2]],
 'Gigante das Nuvens':[['Estrela da manhã',2]],
 'Gigante da Tempestade':[['Espada grande',2]],
 'Marilith':[['Espadas longas',6],['Cauda',1]],
 'Glabrezu':[['Pinças',2],['Garras',2]],
 'Hezrou':[['Mordida',1],['Garras',2]],
 'Nalfeshnee':[['Mordida',1],['Garras',2]],
 'Chasme':[['Garras',2]],
 'Barlgura':[['Mordida',1],['Punhos',2]],
 'Vrock':[['Bico',1],['Garras',1]],
 'Diabo de Correntes':[['Correntes',2]],
 'Diabo de Ossos':[['Garras',2],['Ferrão',1]],
 'Diabo Chifrudo':[['Garfo',2],['Cauda',1]],
 'Diabo do Gelo':[['Lança',2],['Cauda',1]],
 'Diabo do Fosso (Pit Fiend)':[['Mordida',1],['Garras',1],['Cauda',1]],
 'Diabo Barbado':[['Glaive',2]],
 'Erínia':[['Espada longa',3]],
 'Abolete':[['Tentáculo',3]],
 'Drider':[['Espada longa',2]],
 'Medusa':[['Cobra do cabelo',1],['Espada curta',2]],
 'Wight':[['Espada longa',2]],
 'Cria Vampírica':[['Garras',2]],
 'Vampiro':[['Ataque desarmado',2]],
 'Gênio (Djinni)':[['Cimitarra',3]],
 'Efreeti':[['Cimitarra',2]],
 'Anjo Deva':[['Maça',2]],
 'Planetar':[['Espada grande',2]],
 'Golem de Carne':[['Pancada',2]],
 'Golem de Pedra':[['Pancada',2]],
 'Golem de Ferro':[['Espada',2]],
 'Armadura Animada':[['Pancada',2]],
 'Ente (Treant)':[['Pancada',2]],
 'Elemental do Ar':[['Pancada',2]],
 'Elemental da Terra':[['Pancada',2]],
 'Elemental do Fogo':[['Toque',2]],
 'Elemental da Água':[['Pancada',2]],
 'Fera Deslocadora':[['Tentáculo',2]],
 'Corujurso':[['Bico',1],['Garras',1]],
 'Urso-coruja':[['Bico',1],['Garras',1]],
 'Urso Negro':[['Mordida',1],['Garras',1]],
 'Urso Marrom':[['Mordida',1],['Garras',1]],
 'Urso Polar':[['Mordida',1],['Garras',1]],
 'Grifo':[['Bico',1],['Garras',1]],
 'Hipogrifo':[['Bico',1],['Garras',1]],
 'Wyvern':[['Mordida',1],['Ferrão',1]],
 'Águia Gigante':[['Bico',1],['Garras',1]],
 'Centauro (monstro)':[['Pique',1],['Cascos',1]],
 'Escorpião Gigante':[['Garras',2],['Ferrão',1]],
 'Tiranossauro':[['Mordida',1],['Cauda',1]],
 'Velociraptor':[['Mordida',1],['Garras',1]],
 'Esfinge (Ginoesfinge)':[['Garras',2]],
 'Fanático Cultista':[['Adaga',2]],
 'Assassino':[['Espada curta',2]],
 'Espião':[['Espada curta',2]],
 'Chefe Orc':[['Machado grande',2]],
 'Hobgoblin Capitão':[['Espada longa',2]],
 'Espantalho':[['Garras',2]],
 'Lobisomem':[['Mordida',1],['Garras',1]],
 'Gárgula':[['Mordida',1],['Garras',1]]};
COMPENDIUM_MONSTERS.forEach(m=>{
  let steps=MONSTER_MULTIATTACK[m.name];
  if(!steps&&/^Dragão .+ (Adulto|Ancião)$/.test(m.name))
    steps=[['Mordida',1],['Garras',2]];
  if(!steps)return;
  const valid=steps.filter(s=>m.attacks.some(a=>a.name===s[0]));
  if(!valid.length)return;
  m.multiattackData={steps:valid.map(s=>({attackName:s[0],times:s[1]}))};
  if(!(m.traits||[]).some(t=>/ataque m[úu]ltiplo|multiataque/i.test(t[0])))
    m.traits.push(['Ataque múltiplo',
      valid.map(s=>s[1]+'× '+s[0]).join(' + ')
      +' (sequência do Livro dos Monstros — botão 🔁).'])});
// ============================================================
// ETAPA 6 — LENDÁRIOS (Livro dos Monstros): resistência
// lendária (usos/dia) e ações lendárias (3 pontos/rodada;
// custo entre colchetes na prática: [nome, custo, ataque da
// ficha p/ executar de verdade ou '' p/ ação de anúncio]).
// Filhote/Jovem de dragão NÃO têm lendárias no livro — o traço
// genérico do compêndio diz "Adulto/ancião", e é só neles que
// o cadastro vale.
// ============================================================
const MONSTER_LEGENDARY={
 'Lich':{resist:3,actions:[['Truque',1,''],['Toque Paralisante',2,'Toque paralisante'],['Olhar Amedrontador',2,''],['Romper Vida',3,'']]},
 'Diabo do Fosso (Pit Fiend)':{resist:3,actions:[]},
 'Esfinge (Ginoesfinge)':{resist:3,actions:[['Ataque com Garras',1,'Garras'],['Teleporte',2,''],['Conjurar uma Magia',3,'']]},
 'Vampiro':{resist:3,actions:[['Mover',1,''],['Ataque Desarmado',1,'Ataque desarmado'],['Mordida',2,'Mordida']]},
 'Observador (Beholder)':{resist:3,actions:[['Raio Ocular',1,'Raios oculares']]},
 'Unicórnio':{resist:0,actions:[['Cascos',1,'Cascos'],['Véu Brilhante',2,''],['Chifre Curativo',2,'']]},
 'Abolete':{resist:0,actions:[['Detectar',1,''],['Ataque com a Cauda',1,'Cauda'],['Dreno Psíquico',2,'']]}};
COMPENDIUM_MONSTERS.forEach(m=>{
  if(/^Dragão .+ (Adulto|Ancião)$/.test(m.name)&&!MONSTER_LEGENDARY[m.name])
    MONSTER_LEGENDARY[m.name]={resist:3,actions:
      [['Detectar',1,''],['Ataque com a Cauda',2,'Cauda'],
       ['Ataque com a Asa',3,'__asa']]}});
// ETAPA 6 — RECARGA por ataque (além das lidas do texto do
// ataque, ex.: sopros de dragão "recarrega no 5-6").
const MONSTER_RECHARGE={
 'Quimera':{'Sopro de fogo':5},
 'Golem de Ferro':{'Sopro venenoso':6},
 'Górgona':{'Sopro petrificante':5},
 'Mephit de Lama':{'Sopro de lama':6}};
// ETAPA 6 — REGENERAÇÃO (PV no início do turno; travas do
// livro por tipo de dano sofrido desde o último turno dele).
const MONSTER_REGEN={
 'Troll':{amount:10,blockTypes:['fogo','acido']},
 'Oni':{amount:10,blockTypes:[]},
 'Vampiro':{amount:20,blockTypes:[]},
 'Cria Vampírica':{amount:10,blockTypes:[]}};
// ETAPA 6 — AURAS (quem COMEÇA o turno no raio sofre o efeito).
const MONSTER_AURAS={
 'Balor':{kind:'damage',amount:5,dmgType:'fogo',radiusM:1.5,
   label:'Aura de Fogo'},
 'Diabo do Fosso (Pit Fiend)':{kind:'fear',attr:'SAB',dc:21,
   radiusM:6,cond:'amedrontado',label:'Aura de Medo'}};
function monsterSaves(m){const prof=monsterProf(m);
  const strong=ATTRS.filter(a=>m.attrs[a]>=16).slice(0,3);
  return ATTRS.map(a=>a+' '+fmtMod(modOf(m.attrs[a])
    +(strong.includes(a)?prof:0))).join(' · ')}
function monsterSkills(m){const prof=monsterProf(m),out=[];
  const add=(label,attr,extra)=>out.push(label+' '
    +fmtMod(modOf(m.attrs[attr])+prof+(extra||0)));
  if(m.attrs.SAB>=12)add('Percepção','SAB');
  if(m.attrs.DES>=14)add('Furtividade','DES');
  if(m.attrs.FOR>=16)add('Atletismo','FOR');
  if(m.attrs.CAR>=15)add('Intimidação','CAR');
  if(m.attrs.INT>=14)add('Arcanismo','INT');
  return out.length?out.join(' · '):'—'}
// Foto da espécie (anim6): o mestre envia uma imagem que vale p/
// TODOS os monstros desta espécie colocados depois (e atualiza os
// que já estão em cena usando a arte anterior da espécie). A imagem
// é reduzida p/ 256×256 JPEG, igual ao retrato de token, e fica em
// S.monsterPhotos (acervo do mestre, sincroniza já aplicada).
function monsterPhotoFileToDataUrl(file){return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{try{const cv2=document.createElement('canvas');
    cv2.width=cv2.height=256;const x2=cv2.getContext('2d');
    const side=Math.min(im.naturalWidth,im.naturalHeight);
    x2.drawImage(im,(im.naturalWidth-side)/2,(im.naturalHeight-side)/2,side,side,0,0,256,256);
    URL.revokeObjectURL(url);resolve(cv2.toDataURL('image/jpeg',.85))}
    catch(e){URL.revokeObjectURL(url);reject(e)}};
  im.onerror=()=>{URL.revokeObjectURL(url);
    reject(new Error('não consegui ler essa imagem'))};
  im.src=url})}
function monsterCardHtml(m){const sizeLabel=['','Pequeno','Grande','Enorme','Colossal'][m.size||1]||'Médio';
  const gmPhoto=typeof monsterPhotoFor==='function'?monsterPhotoFor(m.name):'';
  const stdArt=typeof tokenArtFor==='function'?tokenArtFor(m.name):'';
  return '<div class="comp-card"><h4>'+m.emoji+' '+esc(m.name)
   +' <span class="small">ND '+esc(m.cr)+' ('+m.xp+' XP) · '+esc(m.type)
   +' · '+sizeLabel+'</span></h4>'
   +'<p class="small">🛡️ CA '+m.ac+' · ❤️ PV '+m.hp+' ('+esc(m.hpFormula)
   +') · 🏃 '+fmtM(m.speedM)+'<br>'
   +ATTRS.map(a=>a+' '+m.attrs[a]+' ('+fmtMod(modOf(m.attrs[a]))+')').join(' · ')
   +'<br>🎲 Resistências: '+monsterSaves(m)
   +'<br>🧠 Perícias: '+monsterSkills(m)
   +(m.resist.length?'<br>🛡️ Resistência a dano: '+esc(m.resist.join(', ')):'')
   +(m.immune.length?'<br>⛔ Imunidade a dano: '+esc(m.immune.join(', ')):'')
   +(m.vuln.length?'<br>💥 Vulnerabilidade: '+esc(m.vuln.join(', ')):'')
   +'<br>👁️ Sentidos: '+esc(m.senses)+' · 🗣️ Idiomas: '+esc(m.langs)
   +'<br>🌍 Ambiente: '+esc(m.env.join(', '))+'</p>'
   +(m.traits.length?'<p class="small">'+m.traits.map(t=>'<b>'+esc(t[0])
     +'.</b> '+esc(t[1])).join('<br>')+'</p>':'')
   +'<p class="small"><b>Ações:</b><br>'+m.attacks.map(a=>'⚔️ '+esc(a.name)
     +' '+fmtMod(a.bonus)+' · '+esc(a.dmgFormula)
     +(a.dmgType?' '+esc(a.dmgType):'')+' · alcance '+fmtM(a.rangeM)
     +(a.props?' · '+esc(a.props):'')).join('<br>')
   +(m.spells.length?'<br>✨ Magias: '+esc(m.spells.join(', ')):'')+'</p>'
   +'<button class="mini" data-comp-monster="'+esc(m.name)
   +'" title="Criar token + ficha NPC funcional na cena atual">➕ Colocar no mapa</button>'
   +' <span class="small">'+(gmPhoto?'🖼️ Foto da espécie: <b>definida por você</b>'
     :stdArt?'🖼️ Foto da espécie: retrato padrão'
     :'🖼️ Foto da espécie: nenhuma (token gerado)')+'</span>'
   +'<div class="row" style="margin-top:4px"><label class="mini" style="cursor:pointer;margin:0" title="Enviar uma foto para TODOS os monstros desta espécie (vale para os próximos colocados e atualiza os que estão em cena com a arte da espécie)">🖼️ '+(gmPhoto?'Trocar foto da espécie':'Definir foto da espécie')+'<input type="file" accept="image/*" data-comp-photo="'+esc(m.name)+'" hidden></label>'
   +(gmPhoto?'<button class="mini" data-comp-photo-rm="'+esc(m.name)+'" title="Remover a sua foto: a espécie volta ao retrato padrão (ou ao token gerado)">↩️ Remover foto</button>':'')
   +'</div></div>'}

// ---------- Gerador de mapas / cenas (só mestre) ----------
function hashSeed(v){let h=2166136261;const s=String(v);
  for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
  return h>>>0}
function rngFrom(seed){let a=hashSeed(seed)||1;return function(){
  a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pickR=(rng,arr)=>arr[Math.floor(rng()*arr.length)];
const MAP_THEMES={
 masmorra:{label:'🏰 Masmorra',kind:'rooms',env:['masmorra','caverna'],dark:'dark',dyn:true,
  floor:'#3f3f52',floor2:'#34344a',wall:'#171724',ground:'#0c0c16',
  names:['Masmorra do Eco','Cripta Esquecida','Covil sob a Colina','Ruínas do Sino','Porões do Castelo Negro'],
  decor:['🕯️','📦','⚱️','🕸️','⛓️','💀']},
 caverna:{label:'🕳️ Caverna',kind:'cave',env:['caverna','subterrâneo'],dark:'dark',dyn:true,
  floor:'#4a4038',floor2:'#3d342c',wall:'#1c1712',ground:'#100c08',
  names:['Caverna do Eco','Gruta dos Morcegos','Toca Profunda','Caverna de Cristal','Buraco do Troll'],
  decor:['🍄','🪨','💎','🦴','🕸️']},
 floresta:{label:'🌲 Floresta',kind:'open',env:['floresta'],dark:'dim',dyn:false,
  floor:'#2d4a22',floor2:'#27401e',wall:'#1a2f14',ground:'#223d1a',
  names:['Clareira dos Sussurros','Bosque Antigo','Floresta das Lanternas','Mata Fechada','Clareira do Cervo'],
  decor:['🌿','🍄','🪵','🌸','🦋']},
 taverna:{label:'🍺 Taverna',kind:'tavern',env:['taverna','vila'],dark:'clear',dyn:false,
  floor:'#6b4a2f',floor2:'#5d3f28',wall:'#2e1f14',ground:'#241812',
  names:['Taverna do Javali Dourado','Estalagem da Lua Cheia','Caneca Quebrada','Pousada do Viajante','Taverna do Corvo'],
  decor:['🍺','🪑','🛢️','🕯️','🎻']},
 vila:{label:'🏘️ Vila',kind:'village',env:['vila','cidade'],dark:'clear',dyn:false,
  floor:'#7a6a4f',floor2:'#6e6046',wall:'#3a2f22',ground:'#4c5a35',
  names:['Vila de Pedra do Riacho','Aldeia do Moinho','Vila das Figueiras','Povoado do Porto','Vila do sino'],
  decor:['🛢️','📦','🐔','🌻','🪵']},
 castelo:{label:'🏯 Castelo',kind:'rooms',env:['castelo','masmorra'],dark:'dim',dyn:true,
  floor:'#55556b',floor2:'#4a4a5f',wall:'#23232f',ground:'#14141e',
  names:['Castelo de Valmora','Fortaleza do Penhasco','Castelo do Corvo','Torre do Regente','Castelo Cinzento'],
  decor:['🕯️','🛡️','⚔️','📜','👑']},
 'pântano':{label:'🐸 Pântano',kind:'open',env:['pântano'],dark:'dim',dyn:false,
  floor:'#3d4a2a',floor2:'#354224',wall:'#1e2a16',ground:'#2c3a20',
  names:['Pântano das Névoas','Brejo do Sapo Rei','Charco Negro','Pântano dos Afogados','Lamaçal Antigo'],
  decor:['🌿','🍄','🦟','🪵','🐸']},
 deserto:{label:'🏜️ Deserto',kind:'open',env:['deserto'],dark:'clear',dyn:false,
  floor:'#c2a15c',floor2:'#b5944f',wall:'#8a6d35',ground:'#d9b96f',
  names:['Dunas do Silêncio','Oásis Perdido','Ruínas de Areia','Deserto do Sol Partido','Vale dos Ossos'],
  decor:['🌵','🦴','🪨','☀️']},
 navio:{label:'⛵ Navio',kind:'ship',env:['mar','navio'],dark:'dim',dyn:false,
  floor:'#7a5a38',floor2:'#6b4e30',wall:'#3a2a18',ground:'#14506e',
  names:['Navio Pérola Negra','Galeão Tempestade','Caravela Aurora','Navio do Capitão Bram','Brigue Serpente'],
  decor:['🛢️','📦','⚓','🕯️','🧭']},
 'cemitério':{label:'⚰️ Cemitério',kind:'cemetery',env:['cemitério','masmorra'],dark:'dark',dyn:true,
  floor:'#3a4038',floor2:'#32382f',wall:'#1c201c',ground:'#2a3028',
  names:['Cemitério da Colina','Campo dos Esquecidos','Cripta da Família Voss','Cemitério do Sino','Jardim dos Mortos'],
  decor:['⚰️','🪦','🕯️','🦇','🌙']},
 templo:{label:'⛪ Templo',kind:'rooms',env:['templo','masmorra'],dark:'dim',dyn:true,
  floor:'#6b6250',floor2:'#5d5544',wall:'#2c2718',ground:'#1a1710',
  names:['Templo da Aurora','Santuário Esquecido','Templo das Cinzas','Capela do Eco','Templo do Sol Nascente'],
  decor:['🕯️','📜','⚱️','🙏','🔔']},
 estrada:{label:'🛤️ Estrada',kind:'open',env:['estrada','floresta'],dark:'clear',dyn:false,
  floor:'#4c6633',floor2:'#435c2c',wall:'#2a3d1c',ground:'#3d5529',
  names:['Estrada das Lanternas','Encruzilhada do Corvo','Ponte Velha','Estrada do Rei','Caminho da Floresta'],
  decor:['🪵','🌿','🪨','🏮']}};
function newGrid(cols,rows,ch){return Array.from({length:rows},
  ()=>Array(cols).fill(ch))}
function gridToTiles(g){return g.map(r=>r.join(''))}
function buildRoomsMap(rng,themeKey){
  const cols=28,rows=19,g=newGrid(cols,rows,'#'),rooms=[];
  const want=themeKey==='taverna'?4:6+Math.floor(rng()*3);
  for(let tries=0;tries<300&&rooms.length<want;tries++){
    const w=4+Math.floor(rng()*5),h=3+Math.floor(rng()*4);
    const x=1+Math.floor(rng()*(cols-w-2)),y=1+Math.floor(rng()*(rows-h-2));
    if(rooms.some(r=>x<r.x+r.w+1&&x+w+1>r.x&&y<r.y+r.h+1&&y+h+1>r.y))continue;
    rooms.push({x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2)})}
  const inRoom=(x,y)=>rooms.some(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h);
  rooms.forEach(r=>{for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)
    g[y][x]='.'});
  const carve=(x,y)=>{if(x>0&&y>0&&x<cols-1&&y<rows-1&&g[y][x]==='#')g[y][x]='.'};
  for(let i=1;i<rooms.length;i++){let{x,y}={x:rooms[i-1].cx,y:rooms[i-1].cy};
    const tx=rooms[i].cx,ty=rooms[i].cy,path=[];
    while(x!==tx){x+=Math.sign(tx-x);path.push([x,y])}
    while(y!==ty){y+=Math.sign(ty-y);path.push([x,y])}
    path.forEach(([px,py],j)=>{carve(px,py);
      const next=path[j+1];
      if(next&&!inRoom(px,py)&&inRoom(next[0],next[1]))g[py][px]='D';
      const prev=path[j-1];
      if(prev&&inRoom(px,py)&&!inRoom(prev[0],prev[1])&&g[prev[1]][prev[0]]==='.')
        g[prev[1]][prev[0]]='D'})}
  const decor=[];const def=MAP_THEMES[themeKey];
  rooms.forEach((r,i)=>{const n=2+Math.floor(rng()*3);
    for(let k=0;k<n;k++)decor.push({x:r.x+Math.floor(rng()*r.w),
      y:r.y+Math.floor(rng()*r.h),icon:pickR(rng,def.decor)});
    if(themeKey==='templo'&&i===0)decor.push({x:r.cx,y:r.y,icon:'⛪'});
    if(themeKey==='castelo'&&i===0)decor.push({x:r.cx,y:r.y,icon:'👑'});
    if(themeKey==='masmorra'&&i===rooms.length-1)
      decor.push({x:r.cx,y:r.cy,icon:'💰'})});
  return{cols,rows,g,decor,spawn:{x:rooms[0].cx,y:rooms[0].cy},rooms}}
function buildCaveMap(rng){
  const cols=28,rows=19;let g=newGrid(cols,rows,'#');
  for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++)
    g[y][x]=rng()<0.44?'#':'.';
  for(let it=0;it<4;it++){const ng=g.map(r=>[...r]);
    for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++){
      let walls=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)
        if(g[y+dy][x+dx]==='#')walls++;
      ng[y][x]=walls>=5?'#':'.'}
    g=ng}
  // mantém só a maior região de chão
  const seen=new Set();let best=[];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(g[y][x]!=='.'||seen.has(x+','+y))continue;
    const region=[],stack=[[x,y]];seen.add(x+','+y);
    while(stack.length){const[cx,cy]=stack.pop();region.push([cx,cy]);
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dx,dy])=>{
        const nx=cx+dx,ny=cy+dy;
        if(nx>=0&&ny>=0&&nx<cols&&ny<rows&&g[ny][nx]==='.'
           &&!seen.has(nx+','+ny)){seen.add(nx+','+ny);stack.push([nx,ny])}})}
    if(region.length>best.length)best=region}
  const keep=new Set(best.map(([x,y])=>x+','+y));
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)
    if(g[y][x]==='.'&&!keep.has(x+','+y))g[y][x]='#';
  // lago subterrâneo num canto da região
  const sorted=[...best].sort((a,b)=>(b[0]+b[1])-(a[0]+a[1]));
  sorted.slice(0,Math.min(10,sorted.length/12)).forEach(([x,y])=>g[y][x]='~');
  const decor=[];best.forEach(([x,y])=>{if(rng()<0.03)
    decor.push({x,y,icon:pickR(rng,MAP_THEMES.caverna.decor)})});
  const spawn=best[Math.floor(best.length/2)]||[2,2];
  return{cols,rows,g,decor,spawn:{x:spawn[0],y:spawn[1]}}}
function buildOpenMap(rng,themeKey){
  const cols=28,rows=19,g=newGrid(cols,rows,'.'),decor=[];
  const def=MAP_THEMES[themeKey];
  const blob=(ch,n,cx,cy,r)=>{for(let i=0;i<n;i++){
      const x=Math.max(1,Math.min(cols-2,Math.round(cx+(rng()-0.5)*r*2)));
      const y=Math.max(1,Math.min(rows-2,Math.round(cy+(rng()-0.5)*r*2)));
      if(Math.abs(x-14)>2||Math.abs(y-9)>2)g[y][x]=ch}};
  if(themeKey==='floresta'){for(let i=0;i<9;i++)
      blob('T',7,2+rng()*24,2+rng()*15,2.2);
    for(let y=0;y<rows;y++){const x=13+Math.round(Math.sin(y/3)*2);
      g[y][x]='p';g[y][x+1]='p'}}
  else if(themeKey==='pântano'){for(let i=0;i<7;i++)
      blob('~',9,3+rng()*22,3+rng()*13,2.4);
    for(let i=0;i<6;i++)blob('T',4,2+rng()*24,2+rng()*15,1.6)}
  else if(themeKey==='deserto'){blob('~',12,21,5,2.6);
    for(let i=0;i<8;i++)blob('r',3,2+rng()*24,2+rng()*15,1.4);
    // ruínas: paredes quebradas
    for(let i=0;i<7;i++)g[3+Math.floor(rng()*4)][3+i]='#';
    for(let i=0;i<5;i++)g[12+i][4]='#'}
  else if(themeKey==='estrada'){for(let x=0;x<cols;x++){
      const y=9+Math.round(Math.sin(x/4)*2);g[y][x]='p';g[y+1][x]='p'}
    for(let i=0;i<8;i++)blob('T',5,2+rng()*24,rng()<0.5?3:15,2);
    blob('r',5,20,4,1.5)}
  for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++)
    if(g[y][x]==='.'&&rng()<0.025)
      decor.push({x,y,icon:pickR(rng,def.decor)});
  if(g[9][14]==='T'||g[9][14]==='~'||g[9][14]==='r')g[9][14]='.';
  return{cols,rows,g,decor,spawn:{x:14,y:9}}}
function buildVillageMap(rng,themeKey){
  const cols=30,rows=20,g=newGrid(cols,rows,'.'),decor=[];
  for(let x=0;x<cols;x++){g[9][x]='p';g[10][x]='p'}
  for(let y=0;y<rows;y++)g[y][15]='p';
  const houses=[[2,2,6,5],[11,1,5,5],[19,2,7,5],[3,13,6,5],[12,14,5,5],[21,13,6,5]];
  houses.forEach(([hx,hy,w,h],hi)=>{
    for(let y=hy;y<hy+h;y++)for(let x=hx;x<hx+w;x++)
      g[y][x]=(x===hx||y===hy||x===hx+w-1||y===hy+h-1)?'#':'f';
    const dx=hx+1+Math.floor(rng()*(w-2));
    g[hy+h-1][dx]='D';
    decor.push({x:hx+1,y:hy+1,icon:hi===0?'🍺':'🛏️'});
    decor.push({x:hx+w-2,y:hy+h-2,icon:pickR(rng,MAP_THEMES[themeKey].decor)})});
  decor.push({x:15,y:9,icon:'⛲'});
  for(let i=0;i<10;i++){const x=1+Math.floor(rng()*28),y=1+Math.floor(rng()*18);
    if(g[y][x]==='.')g[y][x]='T'}
  return{cols,rows,g,decor,spawn:{x:15,y:10}}}
function buildShipMap(rng){
  const cols=30,rows=18,g=newGrid(cols,rows,'~'),decor=[];
  for(let y=4;y<14;y++)for(let x=3;x<27;x++){
    const edge=(y===4||y===13||x===3||x===26
      ||(x<6&&(y<6||y>11))||(x>23&&(y<6||y>11)));
    g[y][x]=edge?'#':'d'}
  // cabines na popa e na proa
  [[4,5,5,7],[22,5,4,7]].forEach(([hx,hy,w,h])=>{
    for(let y=hy;y<hy+h;y++)for(let x=hx;x<hx+w;x++)
      if(x===hx||y===hy||x===hx+w-1||y===hy+h-1)g[y][x]='#';
    g[hy+3][hx+w-1]='D';g[hy+3][hx]='D'});
  decor.push({x:15,y:8,icon:'⛵'},{x:11,y:8,icon:'🧭'},{x:19,y:8,icon:'⚓'});
  for(let i=0;i<8;i++)decor.push({x:9+Math.floor(rng()*13),
    y:5+Math.floor(rng()*8),icon:pickR(rng,['🛢️','📦','🕯️'])});
  return{cols,rows,g,decor,spawn:{x:15,y:9}}}
function buildCemeteryMap(rng){
  const cols=28,rows=19,g=newGrid(cols,rows,'.'),decor=[];
  for(let x=1;x<cols-1;x++){g[1][x]='#';g[rows-2][x]='#'}
  for(let y=1;y<rows-1;y++){g[y][1]='#';g[y][cols-2]='#'}
  g[rows-2][14]='D';g[rows-2][13]='D';
  for(let x=0;x<cols;x++)g[10][x]=g[10][x]==='#'?'#':'p';
  // cripta
  const hx=20,hy=3,w=6,h=5;
  for(let y=hy;y<hy+h;y++)for(let x=hx;x<hx+w;x++)
    g[y][x]=(x===hx||y===hy||x===hx+w-1||y===hy+h-1)?'#':'f';
  g[hy+h-1][hx+2]='D';decor.push({x:hx+2,y:hy+2,icon:'⚰️'});
  for(let i=0;i<26;i++){const x=3+Math.floor(rng()*22),y=3+Math.floor(rng()*13);
    if(g[y][x]==='.')decor.push({x,y,icon:pickR(rng,['🪦','🪦','⚰️','🕯️'])})}
  for(let i=0;i<6;i++){const x=2+Math.floor(rng()*24),y=2+Math.floor(rng()*15);
    if(g[y][x]==='.')g[y][x]='T'}
  return{cols,rows,g,decor,spawn:{x:14,y:15}}}
function buildTavernMap(rng){
  const cols=26,rows=18,g=newGrid(cols,rows,'#'),decor=[];
  for(let y=2;y<16;y++)for(let x=2;x<24;x++)g[y][x]='f';
  // quartos no fundo + cozinha
  for(let y=2;y<7;y++)g[y][17]='#';g[4][17]='D';
  for(let x=17;x<24;x++)g[7][x]='#';g[7][20]='D';
  for(let x=2;x<9;x++)g[6][x]='#';g[6][5]='D';
  for(let x=3;x<10;x++)decor.push({x,y:12,icon:'🍺'}); // balcão
  for(let i=0;i<9;i++)decor.push({x:3+Math.floor(rng()*19),
    y:8+Math.floor(rng()*7),icon:pickR(rng,['🪑','🍺','🕯️','🎻'])});
  decor.push({x:20,y:4,icon:'🛏️'},{x:5,y:4,icon:'🍳'},{x:13,y:15,icon:'🚪'});
  g[15][13]='D';
  return{cols,rows,g,decor,spawn:{x:13,y:14}}}
function generateProcData(themeKey,seed){
  const rng=rngFrom(seed),def=MAP_THEMES[themeKey]||MAP_THEMES.masmorra;
  let built;
  if(def.kind==='rooms')built=buildRoomsMap(rng,themeKey);
  else if(def.kind==='cave')built=buildCaveMap(rng);
  else if(themeKey==='vila')built=buildVillageMap(rng,themeKey);
  else if(themeKey==='navio')built=buildShipMap(rng);
  else if(themeKey==='cemitério')built=buildCemeteryMap(rng);
  else if(themeKey==='taverna')built=buildTavernMap(rng);
  else built=buildOpenMap(rng,themeKey);
  return{theme:themeKey,seed:String(seed),cols:built.cols,rows:built.rows,
    tiles:gridToTiles(built.g),decor:built.decor,spawn:built.spawn,
    suggestedName:pickR(rng,def.names)}}
function procWalls(proc){
  const{cols,rows,tiles}=proc,at=(x,y)=>(x<0||y<0||x>=cols||y>=rows)
    ?'#':tiles[y][x];
  const walk=ch=>['.','f','d','p','D'].includes(ch);
  const solid=ch=>['#','T','r'].includes(ch);
  const hedges=new Map(),vedges=new Map();
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(!solid(at(x,y)))continue;
    if(walk(at(x,y-1))){const k=y;if(!hedges.has(k))hedges.set(k,[]);
      hedges.get(k).push(x)}
    if(walk(at(x,y+1))){const k=y+1;if(!hedges.has(k))hedges.set(k,[]);
      hedges.get(k).push(x)}
    if(walk(at(x-1,y))){const k=x;if(!vedges.has(k))vedges.set(k,[]);
      vedges.get(k).push(y)}
    if(walk(at(x+1,y))){const k=x+1;if(!vedges.has(k))vedges.set(k,[]);
      vedges.get(k).push(y)}}
  const walls=[];
  const merge=(map,horiz)=>{map.forEach((list,line)=>{
    list.sort((a,b)=>a-b);let start=list[0],prev=list[0];
    const flush=()=>walls.push(horiz
      ?{id:uid(),type:'wall',x1:start,y1:line,x2:prev+1,y2:line,open:false}
      :{id:uid(),type:'wall',x1:line,y1:start,x2:line,y2:prev+1,open:false});
    for(let i=1;i<list.length;i++){if(list[i]===prev+1){prev=list[i];continue}
      flush();start=prev=list[i]}
    if(list.length)flush()})};
  merge(hedges,true);merge(vedges,false);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(tiles[y][x]!=='D')continue;
    const horiz=solid(at(x-1,y))||solid(at(x+1,y));
    walls.push(horiz
      ?{id:uid(),type:'door',x1:x,y1:y+0.5,x2:x+1,y2:y+0.5,open:false}
      :{id:uid(),type:'door',x1:x+0.5,y1:y,x2:x+0.5,y2:y+1,open:false})}
  return walls}
function sceneDims(sc){if(sc&&sc.proc)return{w:sc.proc.cols*sc.grid,
    h:sc.proc.rows*sc.grid};
  if(sc&&sc.imgW>0&&sc.imgH>0)return{w:sc.imgW,h:sc.imgH};
  const im=getImg(sc.img);
  return{w:im.naturalWidth||1400,h:im.naturalHeight||900}}
function drawProcMap(sc,g){
  const proc=sc.proc,def=MAP_THEMES[proc.theme]||MAP_THEMES.masmorra;
  const rng=rngFrom(proc.seed+'-decor');
  ctx.fillStyle=def.ground;ctx.fillRect(0,0,proc.cols*g,proc.rows*g);
  for(let y=0;y<proc.rows;y++)for(let x=0;x<proc.cols;x++){
    const ch=proc.tiles[y][x],v=((x*31+y*17)%5)/5;
    let col=null;
    if(ch==='#')col=def.wall;
    else if(ch==='~')col=v>0.5?'#1d5f7a':'#18506a';
    else if(ch==='p')col='#8a7350';
    else if(ch==='f'||ch==='d')col=v>0.5?'#7a5a38':'#6e5030';
    else if(ch==='D')col='#9a6a3a';
    else if(ch==='T'||ch==='r'||ch==='.')col=v>0.5?def.floor:def.floor2;
    if(col){ctx.fillStyle=col;ctx.fillRect(x*g,y*g,g+1,g+1)}
    if(ch==='#'){ctx.fillStyle='rgba(255,255,255,.06)';
      ctx.fillRect(x*g,y*g,g,Math.max(2,g*0.08))}
    if(ch==='~'){ctx.strokeStyle='rgba(180,230,255,.35)';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(x*g+g*0.15,y*g+g*0.55);
      ctx.quadraticCurveTo(x*g+g*0.5,y*g+g*0.35,x*g+g*0.85,y*g+g*0.55);
      ctx.stroke()}}
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=Math.round(g*0.72)+'px sans-serif';
  for(let y=0;y<proc.rows;y++)for(let x=0;x<proc.cols;x++){
    const ch=proc.tiles[y][x];
    if(ch==='T')ctx.fillText(proc.theme==='deserto'?'🌵':'🌲',
      x*g+g/2,y*g+g/2);
    else if(ch==='r')ctx.fillText('🪨',x*g+g/2,y*g+g/2);
    else if(ch==='D')ctx.fillText('🚪',x*g+g/2,y*g+g/2)}
  ctx.font=Math.round(g*0.5)+'px sans-serif';
  (proc.decor||[]).forEach(d=>ctx.fillText(d.icon,
    d.x*g+g/2,d.y*g+g/2))}
function drawSceneBg(sc,im,g){
  if(sc.proc){drawProcMap(sc,g);return}
  if(im&&im.naturalWidth){ctx.drawImage(im,0,0);return}
  ctx.fillStyle='#16162a';ctx.fillRect(0,0,1400,900);
  ctx.fillStyle='#9a96b8';ctx.font='28px sans-serif';
  ctx.fillText(typeof sceneBgMessage==='function'
    ?sceneBgMessage(sc)
    :(sc.blank?'Cena em branco — envie um mapa em Fundo (topo) ou gere um em Cena → 🎲 Gerar mapa':'Carregando mapa…'),40,60)}
const XP_MEDIUM=[0,50,100,150,250,500,600,750,900,1100,1200,1600,2000,2200,
 2500,2800,3100,3900,4200,4900,5700];
function partyInfo(){const pcs=S.chars.filter(c=>c.kind==='player');
  const level=pcs.length?Math.round(pcs.reduce((a,c)=>a+(c.level||1),0)
    /pcs.length):3;
  return{level:Math.max(1,Math.min(20,level)),
    size:Math.max(1,pcs.length||2)}}
function pickEncounter(themeKey,level,size,rng){
  const def=MAP_THEMES[themeKey];
  const budget=(XP_MEDIUM[Math.min(20,level)]||100)*size;
  let pool=COMPENDIUM_MONSTERS.filter(m=>
    m.env.some(e=>def.env.includes(e))&&crNum(m.cr)<=level+1
    &&m.xp<=budget&&m.xp>0);
  if(!pool.length)pool=COMPENDIUM_MONSTERS.filter(m=>m.xp<=budget&&m.xp>0);
  const chosen=[];let spent=0;
  const mult=n=>n>=15?4:n>=11?3:n>=7?2.5:n>=3?2:n===2?1.5:1;
  for(let guard=0;guard<40&&chosen.length<8;guard++){
    const cand=pool[Math.floor(rng()*pool.length)];
    const adj=(spent+cand.xp)*mult(chosen.length+1);
    if(chosen.length&&adj>budget*1.15)continue;
    chosen.push(cand);spent+=cand.xp;
    if(spent*mult(chosen.length)>=budget*0.85)break}
  return{monsters:chosen,budget,adjusted:Math.round(spent*mult(chosen.length))}}
function freeCells(proc,occupied,minDist){
  const out=[],walk=ch=>['.','f','d','p'].includes(ch);
  for(let y=1;y<proc.rows-1;y++)for(let x=1;x<proc.cols-1;x++){
    if(!walk(proc.tiles[y][x]))continue;
    if(occupied.has(x+','+y))continue;
    const d=Math.abs(x-proc.spawn.x)+Math.abs(y-proc.spawn.y);
    if(d<minDist)continue;
    out.push({x,y,d})}
  return out}
function bringPlayerTokens(sc,proc){
  const prev=S.scenes[S.activeScene];
  const playerCharIds=new Set(S.chars.filter(c=>c.kind==='player')
    .map(c=>c.id));
  sc.tokens=sc.tokens.filter(t=>!playerCharIds.has(t.charId));
  const sources=(prev&&prev!==sc?prev.tokens:[])
    .filter(t=>playerCharIds.has(t.charId));
  const chars=S.chars.filter(c=>c.kind==='player');
  const list=sources.length?sources.map(t=>({charId:t.charId,src:t}))
    :chars.map(c=>({charId:c.id,src:null}));
  list.forEach((item,i)=>{
    const c=S.chars.find(x=>x.id===item.charId);if(!c)return;
    const x=proc?proc.spawn.x+(i%3)-1:3+i;
    const y=proc?proc.spawn.y+Math.floor(i/3):3;
    if(item.src){const t=JSON.parse(JSON.stringify(item.src));
      t.id=uid();t.x=x;t.y=y;sc.tokens.push(t)}
    else{const t=tok(c.name,x,y,c.hp,c.ac,c.color,
      {charId:c.id,initMod:modOf(c.attrs.DES)});
      t.hpMax=c.hpMax;t.img=c.img||t.img;sc.tokens.push(t)}})}
function createGeneratedScene(themeKey,opts){
  opts=opts||{};
  if(!isGM()||viewAsPlayer)return null;
  const seed=opts.seed||(themeKey+'-'+Date.now()+'-'
    +Math.floor(Math.random()*1e6));
  const proc=generateProcData(themeKey,seed);
  const def=MAP_THEMES[themeKey];
  const sc={id:uid(),name:opts.name||proc.suggestedName,img:'',
    grid:70,gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],
    tokens:[],walls:procWalls(proc),proc,
    dynamicVision:!!def.dyn,dynamicLight:!!def.dyn,
    darkness:def.dark,dimRangeM:18,allowPlayerDoors:true,
    gmThroughWalls:false,wallSnap:true,spellAreas:[]};
  S.scenes.push(sc);
  if(opts.activate!==false){normalizeWorlds();const _aw=activeWorld();
    if(_aw&&!_aw.sceneIds.includes(sc.id))_aw.sceneIds.push(sc.id)}
  let encounter=null;
  if(opts.populate){
    const rng=rngFrom(seed+'-enc');
    const level=opts.level||partyInfo().level;
    const size=opts.size||partyInfo().size;
    encounter=pickEncounter(themeKey,level,size,rng);
    const occupied=new Set();
    encounter.monsters.forEach(m=>{
      const cells=freeCells(proc,occupied,5)
        .sort((a,b)=>b.d-a.d).slice(0,40);
      if(!cells.length)return;
      const cell=cells[Math.floor(rng()*cells.length)];
      occupied.add(cell.x+','+cell.y);
      addMonsterToScene(m.name,{scene:sc,x:cell.x,y:cell.y,quiet:true})})}
  if(opts.bringPlayers!==false&&opts.activate!==false)
    bringPlayerTokens(sc,proc);
  if(opts.activate!==false){
    S.activeScene=S.scenes.length-1;fittedFor=null}
  save();renderAll();fitIfNeeded();draw();
  if(!opts.quiet)addChat('Sistema','🎲 Mapa gerado: <b>'+esc(sc.name)
    +'</b> ('+esc(def.label)+') com paredes e portas prontas'
    +(encounter?' · encontro de '+encounter.monsters.length
      +' criatura(s), XP ajustado '+encounter.adjusted+'/'+encounter.budget:'')
    +'. Cena normal e editável — regenere ou ajuste como quiser.');
  return{scene:sc,encounter,proc}}

// ---------- Criação de mundo / NPC rápido / nomes (só mestre) ----------
const NAME_POOLS={
 humano:{first:['Aldo','Berta','Caio','Dália','Enzo','Flora','Gael','Helena','Ivo','Júlia','Kaique','Lívia','Milo','Nara','Otávio','Pietra','Rui','Sônia','Tomás','Vera'],
  last:['do Riacho','Ferreiro','das Figueiras','Monteiro','Valente','do Porto','Cinzento','Almeida','do Sino','Ribeiro']},
 elfo:{first:['Aelar','Brianna','Cael','Daeris','Elowen','Faelar','Galad','Halia','Ithil','Laer','Maelis','Naeris','Oriel','Saelis','Thalan','Vaelis'],
  last:['Folha Prata','Rio Lunar','Vento Alto','Estrela Guia','Bosque Fundo','Aurora']},
 'anão':{first:['Borin','Dagna','Durin','Eira','Farin','Gilda','Haldor','Ingrid','Korin','Luna','Morin','Nori','Orla','Runa','Torin','Vera'],
  last:['Marteloferro','Barba de Pedra','Forja Alta','Montanha Cinzenta','Machado Firme','Veio de Ouro']},
 orc:{first:['Brakk','Durog','Ghor','Hagra','Karg','Morga','Narg','Ogra','Rukk','Shagra','Thokk','Urzha','Varg','Yagra'],
  last:['Dente Quebrado','Punho de Pedra','Sangue Frio','Quebra Ossos','do Clã Cinza']},
 tiefling:{first:['Azura','Belial','Cínia','Damaris','Esperança','Fúria','Gael','Ícaro','Lilith','Mórbido','Noite','Raven','Segredo','Vesper'],
  last:['da Cinza','do Abismo','Chama Baixa','Sombra Longa','do Pacto']},
 halfling:{first:['Bilbo','Cora','Dudo','Eloá','Frodo','Gilda','Hugo','Iris','Joca','Lina','Milo','Nina','Pip','Rosa','Téo'],
  last:['Pé Ligeiro','do Bolso Cheio','Colina Verde','Chá da Tarde','Boa Mesa']}};
const NPC_RACES=['Humano','Elfo','Anão','Halfling','Meio-Elfo','Meio-Orc',
 'Tiefling','Gnomo','Draconato','Genasi','Aasimar','Tabaxi','Kenku','Golias'];
const NPC_JOBS=['taverneiro(a)','ferreiro(a)','guarda','mercador(a)','sacerdote',
 'caçador(a)','curandeiro(a)','bibliotecário(a)','capitão da guarda',
 'contrabandista','bardo(a) itinerante','alquimista','fazendeiro(a)',
 'mensageiro(a)','cartógrafo(a)','coveiro(a)','pescador(a)','ourives',
 'treinador(a) de cavalos','espião(ã) disfarçado(a)'];
const NPC_TRAITS=['fala sussurrando e olha para os lados',
 'coleciona chaves antigas','nunca tira o chapéu, nem para dormir',
 'ri alto demais das próprias piadas','anota tudo num caderninho',
 'tem medo de galinhas','oferece chá para qualquer visita',
 'fala com o gato como se fosse gente','coleciona moedas de reinos caídos',
 'canta enquanto trabalha','desconfia de todo mundo de capa',
 'guarda um dado de osso da sorte','fala em rimas quando nervoso(a)',
 'adora fofoca e sabe de tudo da vila'];
const NPC_SECRETS=['esconde um mapa de tesouro no forro da bota',
 'deve dinheiro ao culto local','já foi aventureiro(a) e aposentou o machado',
 'protege um fugitivo no porão','sabe quem roubou o sino da vila',
 'troca cartas com um nobre inimigo','viu o monstro da floresta e sobreviveu',
 'guarda a chave da cripta antiga','é informante da guarda',
 'fez um pacto pequeno e se arrependeu','esconde uma relíquia da família',
 'sabe o nome verdadeiro do vilão local'];
function genName(rng,flavor){
  const pool=NAME_POOLS[flavor]||NAME_POOLS.humano;
  return pickR(rng,pool.first)+' '+pickR(rng,pool.last)}
function generateNpc(seed){
  const rng=rngFrom(seed||('npc-'+Date.now()+'-'+Math.random()));
  const race=pickR(rng,NPC_RACES);
  const flavor=/elfo/i.test(race)?'elfo':/anão/i.test(race)?'anão'
    :/orc/i.test(race)?'orc':/tiefling/i.test(race)?'tiefling'
    :/halfling|gnomo/i.test(race)?'halfling':'humano';
  return{name:genName(rng,flavor),race,job:pickR(rng,NPC_JOBS),
    trait:pickR(rng,NPC_TRAITS),secret:pickR(rng,NPC_SECRETS),
    emoji:pickR(rng,['🧑','🧙','🧝','🧔','👵','👴','🧕','👳','🧛','🧚'])}}
// Token gerado do NPC rápido: ícone+cor pela FUNÇÃO quando dá p/
// identificar (taverneiro, guarda, cultista...); senão, o padrão.
const NPC_ROLE_STYLE=[[/taverneiro|estalajadeiro|taberneiro/i,'🍺','#f59e0b'],
 [/guarda|soldado|capit[ãa]o|sentinela/i,'🛡️','#60a5fa'],
 [/cultista|sacerdote|ac[óo]lito|profeta/i,'🕯️','#a855f7'],
 [/ferreiro|armeiro|ferrador/i,'🔨','#fb923c'],
 [/mensageiro|carteiro|arauto/i,'✉️','#22d3ee'],
 [/mercador|lojista|vendedor|banqueiro/i,'🪙','#facc15'],
 [/curandeiro|herbalista|m[ée]dico|curandeira/i,'🌿','#4ade80'],
 [/fazendeiro|campon[êe]s|agricultor/i,'🌾','#a3e635'],
 [/marinheiro|pescador|capit[ãa]o de navio/i,'⚓','#38bdf8'],
 [/caçador|batedor/i,'🏹','#84cc16'],
 [/nobre|rei|rainha|conselheiro/i,'👑','#f472b6'],
 [/ladr[ãa]o|contrabandista|espi[ãa]o/i,'🗡️','#94a3b8']];
function npcRoleStyle(job){const j=String(job||'');
  for(const[re,icon,color]of NPC_ROLE_STYLE)
    if(re.test(j))return{icon,color};
  return null}
function addNpcToScene(npc,opts){
  opts=opts||{};if(!isGM()||viewAsPlayer)return null;
  const sc=opts.scene||scene();
  const attrs={FOR:10,DES:11,CON:11,INT:11,SAB:12,CAR:12};
  const role=npcRoleStyle(npc.job);
  const npcColor=role?role.color:'#f59e0b';
  const c=newChar('npc',npc.name,npc.race+' · '+npc.job,1,12,11,attrs,
    npcColor,npc.trait);
  c.emoji=role?role.icon:(npc.emoji||'🧑');c.traits='Traço: '+npc.trait;
  c.goal=npc.job;S.chars.push(c);
  const proc=sc.proc;
  const x=opts.x!==undefined?opts.x:(proc?proc.spawn.x+2:4);
  const y=opts.y!==undefined?opts.y:(proc?proc.spawn.y+1:4);
  const t=tok(npc.name,x,y,12,11,npcColor,{charId:c.id,initMod:0});
  t.emoji=c.emoji;t.hpMax=12;sc.tokens.push(t);
  // segredo vai só para o diário local do mestre (não sincroniza)
  S.journal=(S.journal||'')+'\n\n🤫 NPC '+npc.name+' ('+npc.race+', '
    +npc.job+') — traço: '+npc.trait+'. Segredo: '+npc.secret+'.';
  save();renderAll();draw();
  if(!opts.quiet)addChat('Sistema','🧑 NPC <b>'+esc(npc.name)+'</b> ('
    +esc(npc.race)+', '+esc(npc.job)+') entrou na cena. O segredo dele '
    +'foi anotado só no seu diário de mestre.');
  return{c,token:t}}
const WORLD_THEMES={
 'fantasia-clássica':{label:'🏰 Fantasia clássica (Valmora)',
  scenes:['vila','taverna','floresta','masmorra'],
  tone:'heroico e acolhedor, com perigo nas bordas',
  hooks:['O sino da vila sumiu na véspera da festa',
   'Caravanas somem na estrada das lanternas',
   'Um mapa antigo aponta para a cripta sob a colina',
   'O taverneiro pede ajuda: alguém anda roubando o porão',
   'Goblins cobram pedágio na ponte velha']},
 'sombrio':{label:'🌑 Sombrio / horror',
  scenes:['cemitério','vila','caverna','templo'],
  tone:'tenso, névoa e segredos enterrados',
  hooks:['Os mortos não descansam desde a última lua cheia',
   'Uma criança da vila fala com alguém que ninguém vê',
   'O sino toca sozinho à meia-noite',
   'Pegadas saem do cemitério e param na porta da igreja',
   'O padre esconde o registro de óbitos de 30 anos atrás']},
 'pirata':{label:'⛵ Pirata / mar',
  scenes:['navio','vila','caverna','deserto'],
  tone:'aventura salgada, mapas e motins',
  hooks:['O mapa do tesouro foi dividido em três partes',
   'A tripulação jura que o navio está amaldiçoado',
   'Um galeão fantasma aparece nas noites sem lua',
   'O capitão rival oferece trégua — boa demais para ser verdade',
   'Sereias cantam perto dos recifes']},
 'deserto':{label:'🏜️ Deserto / ruínas',
  scenes:['deserto','vila','templo','masmorra'],
  tone:'sol forte, ruínas antigas e água escassa',
  hooks:['O oásis está secando e ninguém sabe por quê',
   'Escavadores sumiram nas ruínas de areia',
   'Uma tempestade revelou uma porta que não existia',
   'O mercador de água cobra caro demais',
   'Escaravelhos de ouro surgem nas dunas']},
 'fada':{label:'🧚 Floresta feérica',
  scenes:['floresta','vila','caverna','templo'],
  tone:'mágico, estranho e cheio de barganhas',
  hooks:['O tempo passa diferente dentro do bosque',
   'Uma fada quer trocar um nome por um favor',
   'As lanternas da estrada acendem sozinhas',
   'Um cervo branco aparece para quem está perdido',
   'A vila esqueceu um dia inteiro']},
 'guerra':{label:'⚔️ Guerra / castelo',
  scenes:['castelo','estrada','vila','masmorra'],
  tone:'cerco, lealdade e escolhas difíceis',
  hooks:['O castelo aguenta mais três dias de cerco',
   'Um espião está dentro das muralhas',
   'A estrada de suprimentos foi cortada',
   'O herdeiro sumiu na noite do ataque',
   'Mercenários oferecem ajuda por um preço estranho']}};

// ---------- Mundos/campanhas (gerado, em branco e o principal) ----------
function normalizeWorlds(){
  if(!Array.isArray(S.worlds))S.worlds=[];
  S.worlds.forEach(w=>{if(!w.id)w.id=uid();
    if(!Array.isArray(w.sceneIds))w.sceneIds=[];
    if(!Array.isArray(w.sceneNames))w.sceneNames=[];
    if(!Array.isArray(w.npcs))w.npcs=[];
    if(!Array.isArray(w.missions))w.missions=[];
    if(!Array.isArray(w.monsters))w.monsters=[];
    if(typeof w.journal!=='string')w.journal=''});
  const claimed=new Set(S.worlds.flatMap(w=>w.sceneIds));
  let main=S.worlds.find(w=>w.id==='mundo-chaves');
  if(!main){main={id:'mundo-chaves',name:'As Chaves de Cinza',
      theme:'principal',tone:'Campanha principal — Reino de Valmora',
      level:5,sceneIds:[],sceneNames:[],npcs:[],missions:[],
      monsters:[],journal:typeof S.journal==='string'?S.journal:'',
      createdAt:0};
    S.worlds.unshift(main)}
  // cenas sem mundo pertencem ao mundo principal (nada se perde)
  (S.scenes||[]).forEach(sc=>{if(sc&&sc.id&&!claimed.has(sc.id)
    &&!main.sceneIds.includes(sc.id))main.sceneIds.push(sc.id)});
  main.sceneNames=main.sceneIds.map(id=>{
    const sc=(S.scenes||[]).find(x=>x.id===id);return sc?sc.name:id});
  if(!S.activeWorldId||!S.worlds.some(w=>w.id===S.activeWorldId))
    S.activeWorldId='mundo-chaves';
  return S.worlds}
const activeWorld=()=>{normalizeWorlds();
  return S.worlds.find(w=>w.id===S.activeWorldId)||S.worlds[0]};
function renderActiveWorld(){const w=activeWorld();const el=$('#worldChip');
  if(el)el.textContent='🌍 '+(w?w.name:'—')}
function switchWorld(worldId,opts){opts=opts||{};
  if(!isGM()||viewAsPlayer)return null;
  normalizeWorlds();
  const world=S.worlds.find(w=>w.id===worldId);
  if(!world)return null;
  const cur=activeWorld();
  if(cur)cur.journal=S.journal||''; // guarda diário/missões do mundo atual
  S.activeWorldId=world.id;
  S.journal=world.journal||'';
  const idx=S.scenes.findIndex(sc=>sc.id===world.sceneIds[0]);
  if(idx>=0){S.activeScene=idx;fittedFor=null;selId=null;
    if(opts.bringPlayers)bringPlayerTokens(S.scenes[idx],
      S.scenes[idx].proc||null)}
  save();renderAll();renderActiveWorld();fitIfNeeded();draw();
  const j=$('#journal');if(j)j.value=S.journal;
  if(!opts.quiet)addChat('Sistema','🌍 Mundo ativo: <b>'+esc(world.name)
    +'</b> — cena <b>'+esc(scene().name)+'</b>. Cenas, NPCs, missões e '
    +'diário deste mundo ficam separados dos outros mundos.');
  return world}
function createBlankWorld(name){
  if(!isGM()||viewAsPlayer)return null;
  normalizeWorlds();
  const sc={id:uid(),name:'Cena em branco',img:'',blank:true,grid:70,
    gridOn:true,snap:true,metersPer:1.5,fog:{},drawings:[],tokens:[],
    walls:[],dynamicVision:false,dynamicLight:false,darkness:'clear',
    dimRangeM:18,allowPlayerDoors:true,gmThroughWalls:false,
    wallSnap:true,spellAreas:[]};
  S.scenes.push(sc);
  const world={id:uid(),
    name:(name||'').trim()||'Novo mundo',
    theme:'em-branco',tone:'',level:partyInfo().level,
    sceneIds:[sc.id],sceneNames:[sc.name],npcs:[],missions:[],
    monsters:[],journal:'',blank:true,createdAt:Date.now()};
  S.worlds.push(world);
  switchWorld(world.id,{quiet:true});
  addChat('Sistema','🆕 Mundo em branco <b>'+esc(world.name)
    +'</b> criado e ativado: uma cena vazia, diário e quadro de missões '
    +'vazios. Coloque seus mapas (Fundo no topo / 🎲 Gerar mapa), NPCs e '
    +'variações. O mundo anterior continua guardado.');
  return world}
function generateWorld(opts){
  opts=opts||{};if(!isGM()||viewAsPlayer)return null;
  const themeKey=opts.theme||'fantasia-clássica';
  const def=WORLD_THEMES[themeKey]||WORLD_THEMES['fantasia-clássica'];
  const seed=opts.seed||('mundo-'+Date.now()+'-'+Math.random());
  const rng=rngFrom(seed);
  const level=Math.max(1,Math.min(20,opts.level||partyInfo().level));
  const name=opts.name||pickR(rng,['Valmora','Terras de Cinza','Reino do Eco',
    'Vale das Lanternas','Costa Partida','Terras do Sino']);
  const prevActive=S.activeScene;
  const sceneIds=[],sceneNames=[];
  def.scenes.forEach((theme,i)=>{
    const made=createGeneratedScene(theme,{seed:seed+'-cena'+i,
      populate:i>0,level,size:opts.size||partyInfo().size,
      activate:false,bringPlayers:false,quiet:true});
    if(made){sceneIds.push(made.scene.id);sceneNames.push(made.scene.name)}});
  const npcs=[];
  for(let i=0;i<5;i++){const npc=generateNpc(seed+'-npc'+i);
    npcs.push(npc);
    const first=S.scenes.find(sc=>sc.id===sceneIds[0]);
    addNpcToScene(npc,{scene:first,quiet:true,
      x:first&&first.proc?first.proc.spawn.x+2+(i%3):4+i,
      y:first&&first.proc?first.proc.spawn.y+2+Math.floor(i/3):5})}
  const missions=def.hooks.map((h,i)=>({title:h,
    place:sceneNames[i%sceneNames.length]||'',
    npc:npcs[i%npcs.length]?npcs[i%npcs.length].name:''}));
  const envs=[...new Set(def.scenes.flatMap(t=>MAP_THEMES[t].env))];
  const monsters=COMPENDIUM_MONSTERS
    .filter(m=>m.env.some(e=>envs.includes(e))&&crNum(m.cr)<=level+2)
    .sort((a,b)=>crNum(a.cr)-crNum(b.cr)).slice(0,14).map(m=>m.name);
  const world={id:uid(),name,theme:themeKey,tone:opts.tone||def.tone,
    level,sceneIds,sceneNames,npcs,missions,monsters,
    createdAt:Date.now()};
  if(!Array.isArray(S.worlds))S.worlds=[];
  S.worlds.push(world);
  world.journal='🌍 MUNDO: '+name+' ('+def.label
    +', nível '+level+') — tom: '+world.tone+'.\nCenas: '
    +sceneNames.join(' · ')+'\nNPCs: '
    +npcs.map(n=>n.name+' ('+n.job+')').join(' · ')
    +'\nMissões:\n'+missions.map(m=>'• '+m.title+' — em '+m.place
      +', gancho com '+m.npc).join('\n')
    +'\nMonstros típicos: '+monsters.join(', ');
  S.activeScene=prevActive;
  save();renderAll();draw();
  addChat('Sistema','🌍 Mundo <b>'+esc(name)+'</b> criado ao lado do atual: '
    +sceneIds.length+' cenas, '+npcs.length+' NPCs e '+missions.length
    +' missões (detalhes e segredos só no seu diário). Ative quando quiser '
    +'em 🗺️ Cena → 🌍 Criar mundo/campanha.');
  return world}
function activateWorld(worldId){
  return switchWorld(worldId,{bringPlayers:true})}
// ---------- Janela dos geradores ----------
let genModalState={lastSceneId:null,npc:null};
function ensureGenModal(){
  let el=document.getElementById('genModal');
  if(el)return el;
  el=document.createElement('div');el.id='genModal';
  el.style.cssText='position:fixed;inset:0;background:rgba(36,31,24,.72);'
    +'display:none;align-items:center;justify-content:center;z-index:1200';
  el.innerHTML='<div style="background:var(--panel2);color:var(--txt);'
    +'border:1px solid #7a2e1f;border-radius:14px;max-width:560px;'
    +'width:92vw;max-height:88vh;overflow:auto;padding:18px" '
    +'id="genModalCard"></div>';
  el.addEventListener('click',e=>{if(e.target===el)el.style.display='none'});
  document.body.appendChild(el);return el}
function openGenModal(html){const el=ensureGenModal();
  el.querySelector('#genModalCard').innerHTML=html
    +'<div style="margin-top:14px;text-align:right">'
    +'<button class="mini" id="genClose">Fechar</button></div>';
  el.style.display='flex';
  el.querySelector('#genClose').onclick=()=>el.style.display='none';
  return el}
const genField=(label,inner)=>'<label style="display:block;margin-top:10px">'
  +label+'</label>'+inner;
function openMapGen(){
  if(!isGM()||viewAsPlayer)return;
  const party=partyInfo();
  const el=openGenModal('<h3 style="margin:0">🎲 Gerar mapa</h3>'
   +'<p class="small">Cena jogável na hora, com paredes e portas desenhadas '
   +'para a visão/luz funcionarem. Vira cena normal e editável. '
   +'Regenerar troca a cena gerada anterior desta janela.</p>'
   +genField('Tema','<select id="genTheme" style="width:100%">'
     +Object.entries(MAP_THEMES).map(([k,v])=>'<option value="'+k+'">'
       +v.label+'</option>').join('')+'</select>')
   +genField('Nome da cena (vazio = sugerido)',
     '<input id="genName" style="width:100%" placeholder="Ex.: Covil do Brakk">')
   +'<label style="display:block;margin-top:10px"><input type="checkbox" '
   +'id="genPopulate" checked> Povoar com monstros/NPCs do compêndio '
   +'(encontro equilibrado por XP)</label>'
   +'<div style="display:flex;gap:8px">'
   +genField('Nível do grupo','<input type="number" id="genLevel" min="1" '
     +'max="20" value="'+party.level+'" style="width:90px">')
   +genField('Jogadores','<input type="number" id="genSize" min="1" max="8" '
     +'value="'+party.size+'" style="width:90px">')+'</div>'
   +'<label style="display:block;margin-top:10px"><input type="checkbox" '
   +'id="genBring" checked> Trazer os tokens dos jogadores para a cena</label>'
   +'<div style="margin-top:14px;display:flex;gap:8px">'
   +'<button id="genDo">🎲 Gerar</button>'
   +'<button id="genRedo">🔁 Regenerar</button></div>'
   +'<p class="small" id="genResult"></p>');
  const run=regen=>{
    if(regen&&genModalState.lastSceneId){
      const idx=S.scenes.findIndex(sc=>sc.id===genModalState.lastSceneId);
      if(idx>=0&&S.scenes.length>1){S.scenes.splice(idx,1);
        S.activeScene=Math.max(0,Math.min(S.activeScene,S.scenes.length-1))}}
    const made=createGeneratedScene(el.querySelector('#genTheme').value,{
      name:el.querySelector('#genName').value.trim()||undefined,
      populate:el.querySelector('#genPopulate').checked,
      level:+el.querySelector('#genLevel').value||party.level,
      size:+el.querySelector('#genSize').value||party.size,
      bringPlayers:el.querySelector('#genBring').checked});
    if(made){genModalState.lastSceneId=made.scene.id;
      el.querySelector('#genResult').innerHTML='✅ <b>'
        +esc(made.scene.name)+'</b> pronta'
        +(made.encounter?' · '+made.encounter.monsters.length
          +' criatura(s): '+made.encounter.monsters.map(m=>esc(m.name))
            .join(', ')+' (XP ajustado '+made.encounter.adjusted+'/'
          +made.encounter.budget+')':'')
        +'. Feche a janela para jogar; edite paredes, névoa e tokens '
        +'como numa cena normal.'}};
  el.querySelector('#genDo').onclick=()=>run(false);
  el.querySelector('#genRedo').onclick=()=>run(true)}
function openWorldGen(){
  if(!isGM()||viewAsPlayer)return;
  const party=partyInfo();
  const worlds=S.worlds||[];
  normalizeWorlds();const curWorld=activeWorld();
  const el=openGenModal('<h3 style="margin:0">🌍 Criar mundo/campanha</h3>'
   +'<p class="small">Mundo ativo agora: <b>'+esc(curWorld.name)+'</b>. '
   +'Trocar de mundo não apaga nenhum: cada um guarda suas cenas, NPCs, '
   +'missões e diário separados.</p>'
   +'<h4>🆕 Mundo em branco (do zero)</h4>'
   +'<p class="small">Nasce vazio de verdade — uma cena em branco '
   +'editável, sem mapa, sem NPCs, sem missões, diário vazio — para '
   +'você colocar os seus mapas, NPCs e variações.</p>'
   +genField('Nome do mundo/campanha',
     '<input id="blankWorldName" style="width:100%" placeholder="Ex.: Terras do Sino">')
   +'<div style="margin-top:10px"><button id="blankWorldDo">🆕 Criar mundo em branco</button></div>'
   +'<h4>🌍 Mundo gerado pronto</h4>'
   +'<p class="small">Gera um pacote inicial ao lado do mundo atual, sem '
   +'apagar nada: cenas temáticas interligadas, NPCs prontos, quadro de '
   +'missões e monstros típicos. Segredos e missões ficam só no seu '
   +'diário de mestre. Tudo editável depois.</p>'
   +genField('Nome do mundo (vazio = sugerido)',
     '<input id="worldName" style="width:100%" placeholder="Ex.: Valmora">')
   +genField('Tema','<select id="worldTheme" style="width:100%">'
     +Object.entries(WORLD_THEMES).map(([k,v])=>'<option value="'+k+'">'
       +v.label+'</option>').join('')+'</select>')
   +genField('Tom (vazio = padrão do tema)',
     '<input id="worldTone" style="width:100%" placeholder="Ex.: heroico, mas com humor">')
   +genField('Nível inicial do grupo',
     '<input type="number" id="worldLevel" min="1" max="20" value="'
     +party.level+'" style="width:90px">')
   +'<div style="margin-top:14px"><button id="worldDo">🌍 Gerar pacote</button></div>'
   +'<p class="small" id="worldResult"></p>'
   +'<h4>Mundos (trocar sem apagar)</h4>'+S.worlds.map(w=>
     '<div class="comp-card"><b>'+esc(w.name)+'</b>'
     +(w.id===S.activeWorldId?' <span class="small">✅ ativo</span>':'')
     +' <span class="small">'
     +esc(w.blank?'🆕 em branco (do zero)'
       :((WORLD_THEMES[w.theme]||{}).label||w.theme))+' · nível '+w.level
     +' · '+w.sceneIds.length+' cenas · '+w.npcs.length+' NPCs · '
     +w.missions.length+' missões</span><br><span class="small">'
     +esc(w.sceneNames.join(' · '))+'</span><br>'
     +(w.id===S.activeWorldId?''
       :'<button class="mini" data-activate-world="'+w.id+'">▶️ Ativar este mundo</button>')
     +'</div>').join(''));
  el.querySelector('#blankWorldDo').onclick=()=>{
    const w=createBlankWorld(el.querySelector('#blankWorldName').value);
    if(w)ensureGenModal().style.display='none'};
  el.querySelector('#worldDo').onclick=()=>{
    const world=generateWorld({
      name:el.querySelector('#worldName').value.trim()||undefined,
      theme:el.querySelector('#worldTheme').value,
      tone:el.querySelector('#worldTone').value.trim()||undefined,
      level:+el.querySelector('#worldLevel').value||party.level});
    if(world)el.querySelector('#worldResult').innerHTML='✅ <b>'
      +esc(world.name)+'</b>: '+world.sceneNames.map(esc).join(' · ')
      +'<br>NPCs: '+world.npcs.map(n=>esc(n.name)+' ('+esc(n.job)+')')
        .join(' · ')
      +'<br>Missões e segredos no 📜 Diário desse mundo. Feche e reabra esta '
      +'janela para ativar o mundo.'};
  el.querySelectorAll('[data-activate-world]').forEach(b=>b.onclick=()=>{
    activateWorld(b.dataset.activateWorld);
    ensureGenModal().style.display='none'})}
function openNpcGen(){
  if(!isGM()||viewAsPlayer)return;
  const el=openGenModal('<h3 style="margin:0">🧑 Gerador de NPC e nomes</h3>'
   +'<p class="small">NPC rápido com nome, raça, profissão, traço e um '
   +'segredo (o segredo vai só para o seu diário, nunca para os '
   +'jogadores).</p><div id="npcResult"></div>'
   +'<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">'
   +'<button id="npcRoll">🎲 Sortear NPC</button>'
   +'<button id="npcAdd">➕ Colocar na cena</button></div>'
   +genField('Gerador de nomes — estilo',
     '<select id="nameFlavor" style="width:100%">'
     +'<option value="humano">Humano</option><option value="elfo">Élfico</option>'
     +'<option value="anão">Anão</option><option value="orc">Orc/goblin</option>'
     +'<option value="tiefling">Tiefling</option>'
     +'<option value="halfling">Halfling/gnomo</option></select>')
   +'<div style="margin-top:10px"><button id="namesRoll">🎲 Sortear 8 nomes</button></div>'
   +'<p class="small" id="namesResult"></p>');
  const show=()=>{const npc=genModalState.npc;
    el.querySelector('#npcResult').innerHTML=npc
      ?'<div class="comp-card"><h4>'+npc.emoji+' '+esc(npc.name)+'</h4>'
       +'<p class="small">'+esc(npc.race)+' · '+esc(npc.job)
       +'<br>🎭 Traço: '+esc(npc.trait)
       +'<br>🤫 Segredo (só você): '+esc(npc.secret)+'</p></div>':''};
  genModalState.npc=generateNpc();show();
  el.querySelector('#npcRoll').onclick=()=>{
    genModalState.npc=generateNpc();show()};
  el.querySelector('#npcAdd').onclick=()=>{
    if(genModalState.npc)addNpcToScene(genModalState.npc)};
  el.querySelector('#namesRoll').onclick=()=>{
    const rng=rngFrom('nomes-'+Date.now()+'-'+Math.random());
    const flavor=el.querySelector('#nameFlavor').value;
    el.querySelector('#namesResult').textContent=
      Array.from({length:8},()=>genName(rng,flavor)).join(' · ')}}

// Filtros do compêndio de monstros + botões dos geradores (só mestre).
(function(){
  const crSel=$('#compCr'),typeSel=$('#compType'),envSel=$('#compEnv');
  if(crSel){[...new Set(COMPENDIUM_MONSTERS.map(m=>m.cr))]
    .sort((a,b)=>crNum(a)-crNum(b)).forEach(cr=>{
      const o=document.createElement('option');o.value=cr;
      o.textContent='ND '+cr;crSel.appendChild(o)})}
  if(typeSel)[...new Set(COMPENDIUM_MONSTERS.map(m=>m.type))].sort()
    .forEach(t=>{const o=document.createElement('option');o.value=t;
      o.textContent=t;typeSel.appendChild(o)});
  if(envSel)[...new Set(COMPENDIUM_MONSTERS.flatMap(m=>m.env))].sort()
    .forEach(e=>{const o=document.createElement('option');o.value=e;
      o.textContent=e;envSel.appendChild(o)});
  [crSel,typeSel,envSel].forEach(sel=>{
    if(sel)sel.onchange=()=>renderCompendium()});
  const bc=$('#compClear');
  if(bc)bc.onclick=()=>{if(typeof resetCompFilters==='function')resetCompFilters()};
  const bm=$('#btnGenMap');if(bm)bm.onclick=openMapGen;
  const bw=$('#btnGenWorld');if(bw)bw.onclick=openWorldGen;
  const bn=$('#btnGenNpc');if(bn)bn.onclick=openNpcGen;
})();
function showRangePreview(c,rangeM,label,locked){
  const t=findCharToken(c);if(!t){showToast(c.name+' não tem token nesta cena.');return}
  rangePreview={tokenId:t.id,rangeM,label};
  rangePreviewLocked=!!locked;draw()}
function clearRangePreview(force){if(rangePreviewLocked&&!force)return;
  rangePreview=null;rangePreviewLocked=false;draw()}


