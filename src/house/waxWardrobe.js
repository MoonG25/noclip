// Dimensions in metres. The profiles belong to individual casts, not to jobs.
// h is crown height before the habitual stoop. shoulder is half the joint span.
// Jaw taper, lid aperture, nose profile and handedness of old repairs are independent.
function cast(id, h, shoulder, coat, lining, wax, hair, style, face, chin, lid, nose, scar, tilt) {
  return {id,h,shoulder,coat,lining,wax,hair,style,face,chin,lid,nose,scar,tilt};
}
export const wardrobe = {
  W01: cast('W01',1.82,.197,0x302b32,0x80523a,0xdabd98,0x75665b,'tonsure',.109,.091,.68,1.23,-1,.02),
  W02: cast('W02',1.89,.229,0x60252c,0xcfad75,0xc9996e,0x271d1a,'part',.124,.069,.90,1.02,2,-.08),
  W03: cast('W03',1.73,.173,0x254547,0x998f79,0xb19977,0x31201d,'pleats',.093,.067,1.07,.91,-3,-.18),
  W04: cast('W04',1.78,.192,0x764235,0xc19b5e,0xc68458,0x542e21,'curl',.101,.084,.77,1.19,4,.09),
  W05: cast('W05',1.94,.212,0x282631,0x78554a,0xd6b28d,0x171317,'bald',.107,.093,.81,1.34,-5,.17),
  W06: cast('W06',1.62,.184,0x393f55,0xb6a88e,0xcf9973,0x46302a,'kerchief',.110,.063,.62,.84,6,.05),
  W07: cast('W07',1.69,.181,0x58323b,0xc99a63,0xe2be9b,0x342520,'crop',.103,.064,1.11,.87,7,-.11),
  W08: cast('W08',1.84,.201,0x272934,0x756775,0xcca180,0x524740,'sweep',.115,.072,.67,1.10,-8,-.23),
  W09: cast('W09',1.80,.180,0x3f4747,0xd7c8a2,0xe2c49e,0x7d5231,'crown',.099,.081,.91,.95,9,.22),
  W10: cast('W10',1.86,.178,0x3d2737,0x896a70,0xcfa181,0x523334,'net',.096,.094,.74,1.14,-10,-.26),
  W11: cast('W11',1.84,.169,0x24394a,0xccaa72,0xcea379,0x241b19,'silver',.094,.075,.82,1.13,11,.13),
  W12: cast('W12',1.66,.171,0x344635,0xab9c7c,0xd5a37c,0x352621,'bun',.105,.063,1.01,.81,-12,-.08),
  W13: cast('W13',1.80,.224,0x222428,0x746747,0xbd8f69,0x665949,'whiskers',.125,.082,.68,1.05,13,-.13),
};

export const trays = {
  W02: { x:.244,z:.188, metal:0xb2b1a2, grip:.171 },
  W04: { x:.196,z:.166, metal:0x9e733a, grip:.146 },
  W07: { x:.130,z:.092, metal:0xbc8945, grip:.000 },
  W11: { x:.194,z:.125, metal:0x96723f, grip:.210 },
};

// Local return of the wax wrist towards the sleeve behind a carried salver.
export const salverCuff=(id,s)=>id==='W11'?[s*.025,-.033,-.032]:[0,-.059,-.034];
