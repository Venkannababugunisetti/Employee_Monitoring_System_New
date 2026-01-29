from sqlalchemy import Column, Integer, String
from database import Base

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True)
    camera_id = Column(String, unique=True, index=True)
    name = Column(String)
    rtsp_url = Column(String)
    status = Column(String, default="active")
