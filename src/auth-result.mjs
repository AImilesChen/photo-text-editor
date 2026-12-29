const status=new URL(location.href).searchParams.get('status')
if('BroadcastChannel' in window){
 const channel=new BroadcastChannel('pte-account')
 channel.postMessage(status)
 channel.close()
}
if(status==='success'||status==='cancelled')window.close()
