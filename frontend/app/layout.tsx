import type {Metadata} from 'next';import './globals.css';
export const metadata:Metadata={title:'MediCore | Hospital Operations',description:'Hospital, appointment and patient care management platform'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
