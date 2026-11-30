// ข้อความภาษาไทยทั้งหมดของระบบรวมไว้ที่นี่ เพื่อให้แก้คำได้จากที่เดียว
export const th = {
  app: {
    name: "ระบบทะเบียนทรัพย์สิน IT",
    shortName: "IT Asset",
    description: "ทะเบียนทรัพย์สิน การยืม-คืน และการตรวจนับอุปกรณ์ IT",
  },
  nav: {
    menu: "เมนู",
    openMenu: "เปิดเมนู",
    dashboard: "ภาพรวม",
    assets: "ทะเบียนทรัพย์สิน",
    catalog: "ยืมอุปกรณ์",
    myRequests: "คำขอของฉัน",
    loanAdmin: "จัดการคำขอยืม",
    stocktake: "ตรวจนับประจำเดือน",
    users: "จัดการผู้ใช้",
    settings: "ข้อมูลอ้างอิง",
  },
  role: {
    ADMIN: "ผู้ดูแลระบบ (IT)",
    USER: "ผู้ใช้งาน",
  },
  home: {
    title: "ยินดีต้อนรับ",
    underConstruction: "ระบบอยู่ระหว่างการพัฒนา เมนูต่าง ๆ จะเปิดใช้ทีละส่วนตามแผนการสร้าง",
  },
} as const;

export type Messages = typeof th;
