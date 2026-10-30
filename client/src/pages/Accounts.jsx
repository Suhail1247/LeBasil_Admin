import {useEffect,useState} from 'react'
import {Alert,Box,Button,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableHead,TableRow,TextField,Typography} from '@mui/material'
import api from '../api'
import {useAuth} from '../auth'
export default function Accounts(){
 const {user}=useAuth(),[rows,setRows]=useState([]),[err,setErr]=useState('')
 const load=()=>api.get('/accounts').then(x=>setRows(x.data)).catch(e=>setErr(e.response?.data?.message||'Access denied'))
 useEffect(()=>{if(['admin','manager'].includes(user?.role))load()},[user])
 const update=async(r)=>{try{await api.put('/accounts/'+r._id,{name:r.name,role:r.role,isActive:r.isActive});load()}catch(e){setErr(e.response?.data?.message||'Update failed')}}
 if(!['admin','manager'].includes(user?.role))return <Alert severity="warning">Accounts management is restricted to administrators and managers.</Alert>
 return <Box><Typography variant="h4">Accounts</Typography><Typography color="text.secondary" sx={{mb:3}}>Users, roles and access control</Typography>
 {err&&<Alert sx={{mb:2}} severity="error">{err}</Alert>}
 <Paper sx={{overflow:'auto'}}><Table><TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Role</TableCell><TableCell>Status</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
 <TableBody>{rows.map(r=><TableRow key={r._id}>
  <TableCell><TextField size="small" value={r.name} onChange={e=>setRows(rows.map(x=>x._id===r._id?{...x,name:e.target.value}:x))}/></TableCell>
  <TableCell>{r.email}</TableCell>
  <TableCell><TextField select size="small" value={r.role} disabled={user.role!=='admin'} onChange={e=>setRows(rows.map(x=>x._id===r._id?{...x,role:e.target.value}:x))}>
   {['admin','manager','staff','viewer'].map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}
  </TextField></TableCell>
  <TableCell><TextField select size="small" value={r.isActive?'active':'disabled'} disabled={user.role!=='admin'} onChange={e=>setRows(rows.map(x=>x._id===r._id?{...x,isActive:e.target.value==='active'}:x))}><MenuItem value="active">Active</MenuItem><MenuItem value="disabled">Disabled</MenuItem></TextField></TableCell>
  <TableCell><Button onClick={()=>update(r)} variant="contained">Save</Button></TableCell>
 </TableRow>)}</TableBody></Table></Paper>
 </Box>
}
