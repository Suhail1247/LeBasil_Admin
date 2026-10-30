import {useState} from 'react'
import {Alert,Box,Button,Paper,Stack,TextField,Typography} from '@mui/material'
import {Link,useNavigate} from 'react-router-dom'
import {useAuth} from '../auth'
export default function Register(){
 const {register}=useAuth(),nav=useNavigate(),[form,setForm]=useState({name:'',email:'',password:''}),[err,setErr]=useState('')
 const submit=async e=>{e.preventDefault();try{await register(form);nav('/dashboard')}catch(x){setErr(x.response?.data?.message||'Registration failed')}}
 return <Box sx={{minHeight:'100vh',display:'grid',placeItems:'center',p:2,bgcolor:'#f7f4f1'}}>
  <Paper sx={{p:4,width:'100%',maxWidth:430}}>
   <Typography variant="h4" fontWeight={900}>Create Account</Typography><Typography color="text.secondary" sx={{mb:3}}>Start your Perfumery OS workspace</Typography>
   {err&&<Alert severity="error" sx={{mb:2}}>{err}</Alert>}
   <Stack component="form" onSubmit={submit} spacing={2}>
    <TextField label="Full name" required value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
    <TextField label="Email" type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/>
    <TextField label="Password" type="password" required inputProps={{minLength:6}} value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/>
    <Button type="submit" variant="contained" size="large">Create Account</Button>
    <Button component={Link} to="/login">Back to Sign In</Button>
   </Stack>
  </Paper>
 </Box>
}
