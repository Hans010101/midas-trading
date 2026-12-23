/** 整机拆解图的线稿与零件位置。零件指向哪个环节由产业链数据决定(ChainDetail.teardown),按 id 对应。 */

import type { ReactNode } from 'react'

export interface TeardownPart { id: string; zh: string; en: string; x: number; y: number }
export interface TeardownDrawing { width: number; height: number; art: ReactNode; parts: TeardownPart[] }

const PAPER = 'var(--midas-cream)'
const GOLD = 'color-mix(in srgb, var(--midas-gold) 26%, var(--midas-cream))'
const GREY = 'color-mix(in srgb, currentColor 13%, var(--midas-cream))'
const RED = 'color-mix(in srgb, var(--midas-red) 16%, var(--midas-cream))'

/** 手机各层沿 x 排开,skewY 做出侧倾;point 把层内坐标换算到画布。 */
const LAYER_TOP = 92
const point = (layer: number, x: number, y: number) => ({
  x: 14 + layer * 100 + x,
  y: Math.round(LAYER_TOP + y - x * Math.tan(16 * Math.PI / 180)),
})
function Layer({ at, fill = PAPER, children }: { at: number; fill?: string; children?: ReactNode }) {
  return (
    <g transform={`translate(${14 + at * 100} ${LAYER_TOP}) skewY(-16)`}>
      <rect width="112" height="232" rx="16" fill={fill} />
      {children}
    </g>
  )
}

const smartphone: TeardownDrawing = {
  width: 640, height: 360,
  art: (
    <>
      <Layer at={0}><path d="M18 60 60 18M18 92 92 18" strokeWidth="1.2" /></Layer>
      <Layer at={1} fill={GREY}>
        <rect x="7" y="7" width="98" height="218" rx="11" fill={PAPER} />
        {[0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => (
          <rect key={`${row}-${column}`} x={18 + column * 28} y={40 + row * 32} width="20" height="20" rx="5" fill={GREY} strokeWidth="1.2" />
        )))}
        <rect x="18" y="190" width="76" height="22" rx="8" fill={GREY} strokeWidth="1.2" />
      </Layer>
      <Layer at={2} fill={GOLD}>
        <rect x="9" y="9" width="94" height="214" rx="10" fill={PAPER} />
        <path d="M42 232v-9M70 232v-9" /><rect x="44" y="224" width="24" height="8" rx="4" fill={GREY} />
        <path d="M0 40h9M0 70h9M103 60h9" />
      </Layer>
      <Layer at={3}>
        <path d="M10 14h92v84H66V70H10z" fill={GREY} />
        <rect x="18" y="24" width="30" height="30" rx="3" fill={GOLD} /><rect x="58" y="22" width="18" height="18" rx="2" /><rect x="74" y="58" width="20" height="24" rx="2" />
        <rect x="12" y="82" width="46" height="112" rx="6" fill={RED} /><path d="M28 82v-7h14v7" />
        <rect x="66" y="196" width="36" height="24" rx="5" fill={GREY} /><path d="M74 203v10M80 203v10M86 203v10M92 203v10" strokeWidth="1.2" />
      </Layer>
      <Layer at={4} fill={GREY}>
        <path d="M14 40h84M14 68h84M14 96h84M14 124h84M14 152h84M14 180h84" strokeWidth="1" strokeDasharray="3 5" />
      </Layer>
      <Layer at={5}>
        <rect x="12" y="14" width="56" height="60" rx="13" fill={GREY} />
        <circle cx="29" cy="31" r="10" fill={PAPER} /><circle cx="29" cy="57" r="10" fill={PAPER} /><circle cx="52" cy="44" r="10" fill={PAPER} />
        <circle cx="29" cy="31" r="4" /><circle cx="29" cy="57" r="4" /><circle cx="52" cy="44" r="4" />
      </Layer>
    </>
  ),
  parts: [
    { id: 'glass', zh: '盖板玻璃', en: 'Cover glass', ...point(0, 50, 140) },
    { id: 'screen', zh: '屏幕', en: 'Display', ...point(1, 56, 162) },
    { id: 'frame', zh: '中框与外观件', en: 'Frame & housing', ...point(2, 56, 60) },
    { id: 'antenna', zh: '射频与天线', en: 'RF & antenna', ...point(2, 14, 118) },
    { id: 'port', zh: '充电与连接', en: 'Charging & connectors', ...point(2, 56, 206) },
    { id: 'chip', zh: '主芯片', en: 'Main chips', ...point(3, 33, 39) },
    { id: 'board', zh: '主板', en: 'Mainboard', ...point(3, 86, 84) },
    { id: 'battery', zh: '电池', en: 'Battery', ...point(3, 35, 142) },
    { id: 'speaker', zh: '声学与马达', en: 'Speaker & haptics', ...point(3, 84, 208) },
    { id: 'heat', zh: '石墨散热膜', en: 'Graphite heat film', ...point(4, 56, 110) },
    { id: 'camera', zh: '摄像头', en: 'Cameras', ...point(5, 74, 44) },
  ],
}

function CarWheel({ x }: { x: number }) {
  return <><circle cx={x} cy="264" r="40" fill={GREY} /><circle cx={x} cy="264" r="27" fill={PAPER} /><path d={`M${x} 237v54M${x - 27} 264h54M${x - 19} 245l38 38M${x + 19} 245l-38 38`} strokeWidth="1.4" /><circle cx={x} cy="264" r="7" fill={PAPER} /></>
}

const vehicle: TeardownDrawing = {
  width: 690, height: 340,
  art: (
    <>
      <path d="M20 304h650" strokeWidth="1.4" />
      <path d="M36 266c-4-30 6-46 34-52l112-20c46-36 104-56 172-56 82 0 150 24 212 54l32 8c12 8 14 34 10 66z" fill={PAPER} />
      <path d="M206 194c38-26 84-42 138-44v44zM358 150c60 0 112 16 162 44H358z" fill={GREY} />
      <path d="M350 194v44M352 204h22M44 222l30-2" strokeWidth="1.4" />
      <path d="M598 212h-26" stroke="var(--midas-red)" strokeWidth="4" />
      <path d="M304 143c4-11 12-14 24-14s20 4 24 9" fill={GOLD} />
      <rect x="50" y="228" width="48" height="30" rx="4" fill={GREY} /><path d="M58 236h32M58 243h32M58 250h32" strokeWidth="1.4" />
      <path d="M136 196h28M138 200l24 6-24 6 24 6-24 6" />
      <path d="M232 194l12-20" /><ellipse cx="246" cy="172" rx="5" ry="11" transform="rotate(-32 246 172)" fill={PAPER} />
      <rect x="202" y="240" width="240" height="30" rx="5" fill={RED} /><path d="M232 240v30M262 240v30M292 240v30M322 240v30M352 240v30M382 240v30M412 240v30" strokeWidth="1.4" />
      <rect x="396" y="202" width="54" height="32" rx="9" fill={GOLD} /><path d="M406 210v16M440 210v16" strokeWidth="1.4" />
      <CarWheel x={150} /><CarWheel x={494} />
      <rect x="634" y="168" width="36" height="136" rx="6" fill={PAPER} /><rect x="641" y="178" width="22" height="20" rx="3" fill={GREY} />
      <path d="M566 226c30 40 44 20 44 0s6-34 24-26" /><circle cx="564" cy="224" r="7" fill={GOLD} />
    </>
  ),
  parts: [
    { id: 'battery', zh: '电芯与电池包', en: 'Battery pack', x: 307, y: 255 },
    { id: 'motor', zh: '电机电控', en: 'Motor & inverter', x: 423, y: 218 },
    { id: 'thermal', zh: '热管理', en: 'Thermal management', x: 62, y: 243 },
    { id: 'cockpit', zh: '座舱与智驾', en: 'Cockpit & autonomy', x: 290, y: 178 },
    { id: 'sensor', zh: '车载传感器', en: 'Sensors', x: 328, y: 114 },
    { id: 'body', zh: '铝合金车身与压铸件', en: 'Aluminium body & castings', x: 262, y: 215 },
    { id: 'damper', zh: '减震与橡胶件', en: 'Dampers & rubber', x: 184, y: 210 },
    { id: 'chassis', zh: '底盘与零部件', en: 'Chassis & components', x: 150, y: 264 },
    { id: 'tire', zh: '轮胎', en: 'Tyres', x: 528, y: 286 },
    { id: 'port', zh: '充电设备', en: 'Charging equipment', x: 652, y: 238 },
  ],
}

function Joint({ x, y, r = 15 }: { x: number; y: number; r?: number }) {
  return <><circle cx={x} cy={y} r={r} fill={GOLD} /><circle cx={x} cy={y} r={r / 2.6} /></>
}

const humanoid: TeardownDrawing = {
  width: 520, height: 520,
  art: (
    <>
      <path d="M60 500h400" strokeWidth="1.4" />
      <path d="M244 84h32v24h-32z" fill={GREY} />
      <rect x="218" y="18" width="84" height="70" rx="30" fill={PAPER} /><rect x="230" y="38" width="60" height="24" rx="12" fill={GREY} />
      <path d="M184 112h152l-18 138H202z" fill={PAPER} /><rect x="222" y="126" width="76" height="42" rx="7" fill={RED} /><rect x="218" y="182" width="84" height="54" rx="7" fill={GREY} /><path d="M232 182v54M246 182v54M260 182v54M274 182v54M288 182v54" strokeWidth="1.2" />
      <path d="M206 254h108l-12 40h-84z" fill={GREY} />
      <path d="M154 146h26l-16 78h-24zM340 146h26l14 78h-24z" fill={PAPER} />
      <path d="M130 238h26l-12 66h-22zM364 238h26l8 66h-22z" fill={PAPER} />
      <path d="M120 312h26v18l-4 20M133 330v24M124 330l-4 20M374 312h26v18l4 20M387 330v24M378 330l-4 20" />
      <path d="M206 306h36l-6 76h-28zM278 306h36l-2 76h-28z" fill={PAPER} />
      <path d="M208 400h28l-4 76h-20zM284 400h28l-4 76h-20z" fill={PAPER} />
      <path d="M222 404v66M298 404v66M216 416l12 6M216 428l12 6M216 440l12 6M216 452l12 6M292 416l12 6M292 428l12 6M292 440l12 6M292 452l12 6" strokeWidth="1.3" />
      <path d="M196 498c0-14 8-22 20-22h16c8 0 12 8 12 22zM276 498c0-14 4-22 12-22h16c12 0 20 8 20 22z" fill={GREY} />
      <Joint x={172} y={132} r={20} /><Joint x={348} y={132} r={20} /><Joint x={144} y={232} /><Joint x={376} y={232} />
      <Joint x={224} y={298} r={17} /><Joint x={296} y={298} r={17} /><Joint x={222} y={391} /><Joint x={298} y={391} />
    </>
  ),
  parts: [
    { id: 'sensor', zh: '传感器', en: 'Sensors', x: 260, y: 50 },
    { id: 'brain', zh: '算力芯片与大模型', en: 'Compute & models', x: 260, y: 147 },
    { id: 'control', zh: '控制器与伺服驱动', en: 'Controllers & servo drives', x: 306, y: 192 },
    { id: 'battery', zh: '电池', en: 'Battery', x: 238, y: 212 },
    { id: 'joint', zh: '关节模组', en: 'Joint modules', x: 172, y: 132 },
    { id: 'harmonic', zh: '谐波减速器', en: 'Harmonic reducers', x: 144, y: 232 },
    { id: 'torque', zh: '无框力矩电机', en: 'Frameless torque motors', x: 224, y: 298 },
    { id: 'screw', zh: '行星滚柱丝杠', en: 'Planetary roller screws', x: 298, y: 438 },
    { id: 'hand', zh: '灵巧手', en: 'Dexterous hands', x: 133, y: 322 },
    { id: 'coreless', zh: '空心杯电机', en: 'Coreless motors', x: 387, y: 322 },
    { id: 'frame', zh: 'PEEK 轻量化骨架', en: 'PEEK lightweight frame', x: 224, y: 344 },
  ],
}

const aircraft: TeardownDrawing = {
  width: 640, height: 340,
  art: (
    <>
      <path d="M494 132l58-88h40l-10 80z" fill={PAPER} /><path d="M540 96h48" strokeWidth="1.4" />
      <path d="M30 184c18-32 70-50 140-52h330c50 0 86-8 112-20l-10 40c-26 30-86 52-150 54H150c-70 0-110-6-120-22z" fill={PAPER} />
      <path d="M62 150c-14 10-24 20-32 34 6 8 20 14 36 18 10-16 8-38-4-52z" fill={GOLD} />
      <path d="M88 146l40-10v22H78z" fill={GREY} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <rect key={i} x={164 + i * 24} y="150" width="11" height="15" rx="5" fill={GREY} strokeWidth="1.3" />)}
      <path d="M418 132c8 24 8 50 0 74M438 132c8 24 8 50 0 74M458 132c8 24 8 48 0 73M478 132c8 22 8 46 0 70" strokeWidth="1.4" />
      <path d="M500 150l98-16 32 8-92 26z" fill={GREY} />
      <path d="M130 206v44M122 250h16" /><circle cx="122" cy="262" r="12" fill={GREY} /><circle cx="140" cy="262" r="12" fill={GREY} />
      <path d="M392 206v52M380 258h26" /><circle cx="378" cy="272" r="15" fill={GREY} /><circle cx="406" cy="272" r="15" fill={GREY} />
      <path d="M216 186h130l170 104-40 8z" fill={PAPER} /><path d="M250 192l216 98M300 190l186 98" strokeWidth="1.3" />
      <path d="M196 232c4-16 14-22 30-22h72c20 0 34 10 46 26-12 16-26 26-46 26h-72c-16 0-26-8-30-30z" fill={GOLD} />
      <ellipse cx="204" cy="236" rx="10" ry="24" fill={GREY} /><path d="M204 213v46M196 224l16 24M212 224l-16 24M244 211v50M264 210v52M284 210v52" strokeWidth="1.3" />
    </>
  ),
  parts: [
    { id: 'radar', zh: '雷达与光电探测', en: 'Radar & sensing', x: 44, y: 182 },
    { id: 'avionics', zh: '航电与连接器', en: 'Avionics & connectors', x: 106, y: 158 },
    { id: 'airframe', zh: '机体结构件', en: 'Airframe structures', x: 290, y: 142 },
    { id: 'forging', zh: '航空锻铸件', en: 'Forgings & castings', x: 448, y: 168 },
    { id: 'material', zh: '航空材料', en: 'Aerospace materials', x: 566, y: 80 },
    { id: 'composite', zh: '复合材料机翼', en: 'Composite wings', x: 440, y: 266 },
    { id: 'engine', zh: '发动机', en: 'Engines', x: 264, y: 236 },
    { id: 'gear', zh: '机电与起落架', en: 'Landing gear & systems', x: 131, y: 244 },
  ],
}

const windTurbine: TeardownDrawing = {
  width: 640, height: 440,
  art: (
    <>
      <path d="M292 206h72l18 186H274z" fill={PAPER} /><path d="M286 268h84M280 330h96" strokeWidth="1.4" />
      <path d="M20 392c20-10 40-10 60 0s40 10 60 0 40-10 60 0 40 10 60 0M380 392c20 10 40 10 60 0s40-10 60 0 40 10 60 0 40-10 60 0" strokeWidth="1.5" />
      <path d="M340 392c0 30 30 34 60 34h220" stroke="var(--midas-gold)" strokeWidth="6" />
      <path d="M160 104h360c16 0 24 8 24 22v58c0 14-8 22-24 22H160z" fill={PAPER} />
      <path d="M96 132C92 84 84 42 98 10c22 30 28 78 22 122zM96 178c-4 60-14 116 0 164 22-46 30-104 24-164z" fill={PAPER} />
      <path d="M160 116c-40-8-74 6-84 39 10 33 44 47 84 39z" fill={GREY} />
      <rect x="160" y="142" width="104" height="26" fill={GREY} />
      <rect x="196" y="126" width="26" height="58" rx="4" fill={GOLD} />
      <circle cx="209" cy="136" r="5" /><circle cx="209" cy="174" r="5" />
      <path d="M264 122h52l16 14v38l-16 14h-52z" fill={RED} /><path d="M282 122v66M300 122v66" strokeWidth="1.4" />
      <rect x="332" y="148" width="40" height="14" fill={GREY} />
      <rect x="372" y="120" width="84" height="70" rx="8" fill={GOLD} /><path d="M388 120v70M402 120v70M426 120v70M440 120v70" strokeWidth="1.4" />
      <rect x="474" y="118" width="54" height="74" rx="4" fill={GREY} /><path d="M484 130h34M484 140h34M484 150h34" strokeWidth="1.4" />
    </>
  ),
  parts: [
    { id: 'blade', zh: '叶片', en: 'Blades', x: 108, y: 66 },
    { id: 'hub', zh: '轮毂铸件与主轴', en: 'Hub casting & main shaft', x: 116, y: 155 },
    { id: 'bearing', zh: '轴承', en: 'Bearings', x: 209, y: 155 },
    { id: 'gearbox', zh: '齿轮箱', en: 'Gearbox', x: 294, y: 155 },
    { id: 'magnet', zh: '发电机永磁体', en: 'Generator magnets', x: 414, y: 155 },
    { id: 'converter', zh: '变流器', en: 'Converter', x: 501, y: 170 },
    { id: 'tower', zh: '塔筒与基础', en: 'Tower & foundation', x: 328, y: 300 },
    { id: 'cable', zh: '海缆', en: 'Subsea cable', x: 520, y: 420 },
  ],
}

function Gpu({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect x={x} y={y} width="78" height="62" rx="4" fill={PAPER} />
      <rect x={x + 21} y={y + 13} width="36" height="36" rx="2" fill={GOLD} />
      {[0, 1, 2].flatMap((i) => [6, 61].map((dx) => <rect key={`${i}-${dx}`} x={x + dx} y={y + 9 + i * 16} width="11" height="12" rx="1.5" fill={RED} strokeWidth="1.3" />))}
    </>
  )
}

const server: TeardownDrawing = {
  width: 640, height: 400,
  art: (
    <>
      <rect x="16" y="16" width="608" height="368" rx="10" fill={PAPER} />
      <rect x="134" y="34" width="392" height="332" rx="6" fill={GREY} />
      {[0, 1, 2, 3].map((i) => <g key={i}><rect x="32" y={40 + i * 82} width="82" height="66" rx="4" fill={PAPER} /><circle cx="60" cy={73 + i * 82} r="18" /><path d={`M88 ${56 + i * 82}h16M88 ${66 + i * 82}h16M88 ${76 + i * 82}h16`} strokeWidth="1.4" /></g>)}
      {[0, 1, 2, 3].flatMap((row) => [0, 1].map((column) => <Gpu key={`${row}-${column}`} x={156 + column * 124} y={48 + row * 80} />))}
      <path d="M257 36v328M268 36v328M234 79h23M234 159h23M234 239h23M234 319h23M268 79h12M268 159h12M268 239h12M268 319h12" stroke="var(--midas-red)" strokeWidth="2.4" />
      {[0, 1, 2].map((i) => <g key={i}><rect x="408" y={62 + i * 104} width="68" height="68" rx="4" fill={GOLD} /><rect x="424" y={78 + i * 104} width="36" height="36" rx="2" fill={PAPER} /></g>)}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <g key={i}><rect x="542" y={38 + i * 41} width="68" height="28" rx="3" fill={GREY} /><path d={`M596 ${46 + i * 41}h28M596 ${58 + i * 41}h28`} strokeWidth="1.4" /></g>)}
      <path d="M476 80h66M476 96h40v24h26M476 200h66M476 304h66M476 290h40v-28h26" strokeWidth="1.3" />
    </>
  ),
  parts: [
    { id: 'gpu', zh: 'AI 芯片', en: 'AI accelerators', x: 195, y: 79 },
    { id: 'hbm', zh: 'HBM 与存储', en: 'HBM & memory', x: 347, y: 159 },
    { id: 'package', zh: '先进封装与基板', en: 'Advanced packaging', x: 195, y: 239 },
    { id: 'cooling', zh: '液冷', en: 'Liquid cooling', x: 262, y: 200 },
    { id: 'pcb', zh: '高速 PCB', en: 'High-speed PCB', x: 386, y: 348 },
    { id: 'switch', zh: '交换芯片', en: 'Switch chips', x: 442, y: 200 },
    { id: 'optics', zh: '光模块', en: 'Optical modules', x: 566, y: 134 },
    { id: 'power', zh: '电源', en: 'Power supplies', x: 72, y: 155 },
    { id: 'system', zh: '整机', en: 'Complete servers', x: 600, y: 370 },
  ],
}

function Bogie({ x }: { x: number }) {
  return (
    <>
      <path d={`M${x - 62} 256h124l-10 20H${x - 52}z`} fill={GOLD} />
      {[-36, 36].map((dx) => <g key={dx}><circle cx={x + dx} cy="282" r="22" fill={GREY} /><circle cx={x + dx} cy="282" r="6" fill={PAPER} /></g>)}
      <path d={`M${x - 8} 246l16 5-16 5 16 5`} strokeWidth="1.5" />
    </>
  )
}

const train: TeardownDrawing = {
  width: 640, height: 350,
  art: (
    <>
      <path d="M10 40h620M10 24h620M90 24v16M250 24v16M410 24v16M570 24v16" strokeWidth="1.5" />
      <path d="M176 108l42-34-34-32h48M166 108h70" stroke="var(--midas-gold)" strokeWidth="3.5" />
      <path d="M10 108h420c86 2 146 50 180 112 8 16 2 26-14 26H10z" fill={PAPER} />
      <path d="M452 124c42 8 78 32 104 64h-74c-16 0-30-8-30-24z" fill={GREY} />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={86 + i * 72} y="134" width="50" height="34" rx="8" fill={GREY} />)}
      <rect x="28" y="130" width="40" height="112" rx="5" /><path d="M48 130v112" strokeWidth="1.4" />
      <path d="M10 206h586" stroke="var(--midas-red)" strokeWidth="4" />
      <path d="M592 246v14h-60" />
      <Bogie x={150} /><Bogie x={430} />
      <path d="M10 306h620" strokeWidth="5" />
      {Array.from({ length: 15 }, (_, i) => <rect key={i} x={18 + i * 42} y="312" width="22" height="12" fill={GREY} strokeWidth="1.3" />)}
      <path d="M612 306V92" /><rect x="600" y="62" width="24" height="56" rx="7" fill={PAPER} /><circle cx="612" cy="76" r="6" fill={RED} /><circle cx="612" cy="90" r="6" fill={GOLD} /><circle cx="612" cy="104" r="6" fill={GREY} />
    </>
  ),
  parts: [
    { id: 'power', zh: '供电与接触网', en: 'Power supply & catenary', x: 206, y: 82 },
    { id: 'signal', zh: '信号与控制', en: 'Signalling & control', x: 594, y: 100 },
    { id: 'body', zh: '车体与内装', en: 'Car body & interior', x: 264, y: 186 },
    { id: 'traction', zh: '牵引与制动', en: 'Traction & braking', x: 430, y: 262 },
    { id: 'axle', zh: '车轴', en: 'Axles', x: 114, y: 282 },
    { id: 'damper', zh: '减振橡胶件', en: 'Rubber dampers', x: 150, y: 246 },
    { id: 'rail', zh: '钢轨与道岔', en: 'Rails & turnouts', x: 300, y: 312 },
    { id: 'train', zh: '整车', en: 'Trainsets', x: 540, y: 210 },
  ],
}

export const TEARDOWN_ART: Readonly<Record<string, TeardownDrawing>> = {
  smartphone, 'nev-battery': vehicle, humanoid, aircraft, 'wind-power': windTurbine, 'ai-compute': server, 'rail-transit': train,
}
