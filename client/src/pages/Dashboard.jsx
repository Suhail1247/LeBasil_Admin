import {useEffect,useState} from 'react'
import {Alert,Box,Card,CardContent,Grid,Stack,Typography} from '@mui/material'
import {Inventory2,Biotech,Factory,LocalFlorist,Warning,AttachMoney} from '@mui/icons-material'
import api from '../api'
function Kpi({icon,label,value,sub}){return <Card><CardContent><Stack direction="row" spacing={2} alignItems="center">
 <Box sx={{p:1.2,bgcolor:'#f2e8ed',borderRadius:2,color:'#7a3e55'}}>{icon}</Box>
 <Box><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h5" fontWeight={900}>{value}</Typography>{sub&&<Typography variant="caption" color="text.secondary">{sub}</Typography>}</Box>
 </Stack></CardContent></Card>}
export default function Dashboard(){
 const [d,setD]=useState(null),[err,setErr]=useState('')
 useEffect(()=>{api.get('/dashboard/summary').then(x=>setD(x.data)).catch(e=>setErr(e.response?.data?.message||'Dashboard unavailable'))},[])
 if(err)return <Alert severity="error">{err}</Alert>
 if(!d)return <Typography>Loading dashboard…</Typography>
 return <Box><Typography variant="h4" sx={{mb:.5}}>Dashboard</Typography><Typography color="text.secondary" sx={{mb:3}}>Overview of your perfumery operation</Typography>
  <Grid container spacing={2}>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<Inventory2/>} label="Materials" value={d.materials}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<Biotech/>} label="Active Formulas" value={d.formulas}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<Factory/>} label="Open Batches" value={d.batches}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<LocalFlorist/>} label="Products" value={d.products}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<Warning/>} label="Low Stock" value={d.lowStock}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<AttachMoney/>} label="Sales" value={`₹${Number(d.revenue).toLocaleString()}`}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<AttachMoney/>} label="Purchases" value={`₹${Number(d.purchases).toLocaleString()}`}/></Grid>
   <Grid size={{xs:12,sm:6,md:3}}><Kpi icon={<AttachMoney/>} label="Est. Profit" value={`₹${Number(d.estimatedProfit).toLocaleString()}`}/></Grid>
  </Grid>
  <Card sx={{mt:3}}><CardContent><Typography variant="h6" fontWeight={800}>Operating Areas</Typography><Typography color="text.secondary">Materials → Inventory → Formulas → Production → Evaluation → Finance</Typography></CardContent></Card>
 </Box>
}
