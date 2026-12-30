import { defineConfig } from 'astro/config'
import starlight from '@astrojs/starlight'

const group=(label,en,items)=>({label,translations:{en},items:items.map(slug=>({slug}))})
export default defineConfig({
  trailingSlash:"always",
  site:process.env.DOCS_URL,
  devToolbar:{enabled:false},
  integrations:[starlight({
    title:"Vern Docs", favicon:"/vern.svg",credits:false,
    defaultLocale:"root",locales:{root:{label:"Indonesia",lang:"id"},en:{label:"English",lang:"en"}},
    components:{PageTitle:"./src/components/Title.astro",SiteTitle:"./src/components/Brand.astro", Sidebar:"./src/components/Sidebar.astro"},
    customCss:["./src/styles/docs.css"],
    social:[{icon:"github",label:"GitHub",href:"https://github.com/a-man-called-q/vern"}],
    sidebar:[
      group("Memulai","Getting started",["","quickstart","concepts","cli"]),
      group("Panduan","Guides",["auth","tenants","data","workflows","ui","deployment"]),
      group("Ekstensi","Extensions",["plugins","runtime","ai","mcp"]),
      group("Referensi","Reference",["api","recipes","erp","dim"])
    ]
  })]
})
