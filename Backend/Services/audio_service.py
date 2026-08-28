import re,os,asyncio,time,edge_tts
from uuid import uuid4
from Utils.dashboard import update_dashboard
async def text_to_speech(text:str,voice="en-US-GuyNeural",max_chars=500):
    start=time.time()
    text=re.sub(r"```[\s\S]*?```","",text)
    text=re.sub(r"`([^`]*)`",r"\1",text)
    text=re.sub(r"\[([^\]]+)\]\([^)]+\)",r"\1",text)
    text=re.sub(r"^#{1,6}\s*","",text,flags=re.MULTILINE)
    text=re.sub(r"(\*\*|\*|__|_)","",text)
    text=re.sub(r"^>\s*","",text,flags=re.MULTILINE)
    text=re.sub(r"^\s*[-*+]\s+","",text,flags=re.MULTILINE)
    text=re.sub(r"^\s*\d+\.\s+","",text,flags=re.MULTILINE)
    text=re.sub(r"\n{2,}","\n",text)
    text=re.sub(r"[ \t]+"," ",text).strip()

    sentences=re.split(r'(?<=[.!?])\s+',text)
    chunks=[]
    current=""

    for sentence in sentences:
        sentence=sentence.strip()
        if not sentence: continue
        if len(current)+len(sentence)+1>max_chars:
            if current: chunks.append(current.strip())
            current=sentence
        else: current+=((" " if current else "")+sentence)

    if current: chunks.append(current.strip())
    if not chunks: chunks=["No text to process."]

    async def generate(chunk,index):
        audio=bytearray()
        async for data in edge_tts.Communicate(chunk,voice).stream():
            if data["type"]=="audio": audio.extend(data["data"])
        return index,bytes(audio)

    results=await asyncio.gather(*[generate(chunk,i) for i,chunk in enumerate(chunks)])
    results.sort(key=lambda x:x[0])
    audio=b"".join(data for _,data in results)

    BASE_DIR=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    AUDIO_DIR=os.path.join(BASE_DIR,"Audio")
    os.makedirs(AUDIO_DIR,exist_ok=True)
    filename=f"{uuid4()}.mp3"
    output_path=os.path.join(AUDIO_DIR,filename)

    with open(output_path,"wb") as f: f.write(audio)
    update_dashboard("voice", "output_voice")
    return f"/audio/{filename}"

#return f"/audio/{filename}"