import {useState} from 'react'
import {Alert,Box,Button,Paper,Stack,TextField,Typography} from '@mui/material'
import {Link,useNavigate} from 'react-router-dom'
import {useAuth} from '../auth'
export default function Login(){
 const {login}=useAuth(),nav=useNavigate(),[form,setForm]=useState({email:'',password:''}),[err,setErr]=useState('')
 const submit=async e=>{e.preventDefault();try{await login(form.email,form.password);nav('/dashboard')}catch(x){setErr(x.response?.data?.message||'Login failed')}}
 return <Box sx={{minHeight:'100vh',display:'grid',placeItems:'center',p:2,bgcolor:'#f7f4f1'}}>
  <Paper sx={{p:4,width:'100%',maxWidth:430}}>
   <Typography variant="h4" fontWeight={900}> Malabar prive</Typography><Typography color="text.secondary" sx={{mb:3}}>Sign in to your workspace</Typography>
   {err&&<Alert severity="error" sx={{mb:2}}>{err}</Alert>}
   <Stack component="form" onSubmit={submit} spacing={2}>
    <TextField label="Email" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
    <TextField label="Password" type="password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
    <Button type="submit" variant="contained" size="large">Sign In</Button>
    <Button component={Link} to="/register">Create an account</Button>
   </Stack>
  </Paper>
 </Box>
}
