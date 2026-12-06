
import * as React from 'preact'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { DateDiff, GetCurrentTime, requirejs } from 'partic2/jsutils1/base';
import { GetJsEntry, selectFile } from 'partic2/jsutils1/webutils';
import { setBaseWindowView } from 'partic2/pComponentUi/workspace';
import { recognize } from './paddleocr';

const __name__=requirejs.getLocalRequireModule(require);

class OcrDemo extends React.Component<{},{
    imageUrl:string|null,
    fileName:string,
    status:string,
    result:string,
    error:string,
    busy:boolean
}>{
    constructor(p:any,c:any){
        super(p,c);
        this.setState({imageUrl:null,fileName:'',status:'',result:'',error:'',busy:false});
    }
    imageEl:HTMLImageElement|null=null;

    chooseImage=async()=>{
        let files=await selectFile();
        if(files==null||files.length===0)return;
        let file=files[0];
        if(this.state.imageUrl!=null)URL.revokeObjectURL(this.state.imageUrl);
        let imageUrl=URL.createObjectURL(file);
        let imageEl=new Image();
        let loaded=new Promise<void>((resolve,reject)=>{
            imageEl.onload=()=>resolve();
            imageEl.onerror=()=>reject(new Error('图片加载失败'));
        });
        imageEl.src=imageUrl;
        this.imageEl=null;
        this.setState({imageUrl,fileName:file.name,status:'',result:'',error:''});
        try{
            await loaded;
            this.imageEl=imageEl;
        }catch(err:any){
            this.setState({error:String(err?.message??err)});
        }
    }

    runOcr=async()=>{
        if(this.imageEl==null){
            this.setState({error:'请先选择一张图片。'});
            return;
        }
        this.setState({busy:true,status:'正在加载模型并识别…',result:'',error:''});
        try{
            let startAt=GetCurrentTime();
            let res=await recognize(this.imageEl);
            let endAt=GetCurrentTime();
            this.setState({result:JSON.stringify(res,undefined,2),status:`完成，耗时${DateDiff(endAt,startAt,'second')}秒`,busy:false});
        }catch(err:any){
            this.setState({error:String(err?.message??err),status:'失败',busy:false});
        }
    }

    render(){
        return <div style={{display:'flex',flexDirection:'column',height:'100%',padding:'8px',gap:'8px',boxSizing:'border-box'}}>
            <div style={{display:'flex',gap:'8px',flexWrap:'wrap',alignItems:'center'}}>
                <input type='button' value='选择图片' onClick={this.chooseImage} disabled={this.state.busy}/>
                <span>{this.state.fileName}</span>
                <input type='button' value='识别' onClick={this.runOcr}
                    disabled={this.state.busy||this.state.imageUrl==null}/>
                <span style={{opacity:0.6}}>PP-OCRv2 (中文/英文/数字)</span>
            </div>
            {this.state.imageUrl!=null?
                <img src={this.state.imageUrl} style={{maxWidth:'100%',maxHeight:'240px',objectFit:'contain'}}/>
                :null}
            {this.state.status!==''?
                <div>{this.state.status}</div>:null}
            {this.state.error!==''?
                <div style={{color:'#c00',whiteSpace:'pre-wrap'}}>{this.state.error}</div>:null}
            <textarea readOnly value={this.state.result} style={{
                flexGrow:1,flexShrink:1,minHeight:'120px',width:'100%',
                boxSizing:'border-box',fontFamily:'monospace',whiteSpace:'pre-wrap'
            }}/>
        </div>
    }
}

//Open from packageManager.
export function main(args:string){
    if(args=='webui'){
        openNewWindow(<OcrDemo/>,{title:'PaddleOCR'});
    }
}

//Optional support when module is open from url directly. like http://xxxx/pxseed/index.html?__jsentry=<moduleName>
(async ()=>{
    if(__name__==GetJsEntry()){
        setBaseWindowView(<OcrDemo/>);
    }
})();
