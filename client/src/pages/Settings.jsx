import {Box,Card,CardContent,Grid,Typography} from '@mui/material'
export default function Settings(){
 return <Box><Typography variant="h4">Settings</Typography><Typography color="text.secondary" sx={{mb:3}}>Workspace configuration</Typography>
 <Grid container spacing={2}>
  {[
   ['Company Profile','Business name, address, contact information and default currency.'],
   ['Inventory','Units, reorder thresholds, stock valuation and adjustment policies.'],
   ['Formulas','Formula numbering, version rules and approval workflow.'],
   ['Production','Batch numbering, production units, wastage and yield settings.'],
   ['Evaluation','Scoring scales for blotter, skin and performance tests.'],
   ['Finance','Currency, tax categories, fiscal year and P&L configuration.'],
   ['Documents','Document types, expiry reminders and storage configuration.'],
   ['Security','Account roles, sessions, authentication and audit policies.']
  ].map(([a,b])=><Grid size={{xs:12,md:6}} key={a}><Card><CardContent><Typography variant="h6" fontWeight={800}>{a}</Typography><Typography color="text.secondary">{b}</Typography></CardContent></Card></Grid>)}
 </Grid></Box>
}
