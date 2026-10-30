import 'dotenv/config'
import {connectDB} from './config/db.js'
import Material from './models/Material.js'
import Entity from './models/Entity.js'

await connectDB()
await Material.deleteMany({})
await Entity.deleteMany({})
await Material.insertMany([
 {name:'Iso E Super',code:'AC-001',category:'Aroma Chemicals',unit:'kg',currentStock:12,reorderLevel:5,unitCost:28},
 {name:'Bergamot Oil',code:'NAT-001',category:'Naturals',unit:'kg',currentStock:4,reorderLevel:3,unitCost:65},
 {name:'Ethanol 96%',code:'SOL-001',category:'Solvents',unit:'L',currentStock:180,reorderLevel:50,unitCost:2.5},
 {name:'50ml Glass Bottle',code:'PKG-001',category:'Packaging Materials',unit:'pcs',currentStock:600,reorderLevel:100,unitCost:0.85}
])
await Entity.insertMany([
 {name:'Aurum Eau de Parfum',code:'PRD-001',category:'Product',status:'active',description:'Core EDP product'},
 {name:'Acme Aromatics',code:'SUP-001',category:'Supplier',status:'active',description:'Aroma chemical supplier'}
])
console.log('Seed complete')
process.exit()
