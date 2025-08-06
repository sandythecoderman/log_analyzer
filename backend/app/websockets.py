import asyncio
import json
from typing import Dict, Set
from fastapi import WebSocket, WebSocketDisconnect
import logging

logger = logging.getLogger(__name__)

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {
            "alerts": set(),
            "logs": set(),
            "general": set()
        }

    async def connect(self, websocket: WebSocket, channel: str = "general"):
        await websocket.accept()
        if channel not in self.active_connections:
            self.active_connections[channel] = set()
        self.active_connections[channel].add(websocket)
        logger.info(f"WebSocket connected to channel: {channel}")

    def disconnect(self, websocket: WebSocket, channel: str = "general"):
        if channel in self.active_connections:
            self.active_connections[channel].discard(websocket)
        logger.info(f"WebSocket disconnected from channel: {channel}")

    async def send_personal_message(self, message: str, websocket: WebSocket):
        try:
            await websocket.send_text(message)
        except Exception as e:
            logger.error(f"Error sending personal message: {e}")

    async def broadcast_to_channel(self, message: str, channel: str = "general"):
        if channel not in self.active_connections:
            return

        disconnected = set()
        for connection in self.active_connections[channel].copy():
            try:
                await connection.send_text(message)
            except Exception as e:
                logger.error(f"Error broadcasting to {channel}: {e}")
                disconnected.add(connection)

        # Remove disconnected connections
        for connection in disconnected:
            self.active_connections[channel].discard(connection)

    async def broadcast_alert(self, alert_data: dict):
        """Broadcast alert to all connected clients"""
        message = {
            "type": "alert",
            "data": alert_data,
            "timestamp": alert_data.get("timestamp", "")
        }
        await self.broadcast_to_channel(json.dumps(message), "alerts")
        await self.broadcast_to_channel(json.dumps(message), "general")

    async def broadcast_log_update(self, log_data: dict):
        """Broadcast log updates to connected clients"""
        message = {
            "type": "log_update",
            "data": log_data,
            "timestamp": log_data.get("timestamp", "")
        }
        await self.broadcast_to_channel(json.dumps(message), "logs")

    async def broadcast_system_notification(self, notification: dict):
        """Broadcast system notifications"""
        message = {
            "type": "notification",
            "data": notification
        }
        await self.broadcast_to_channel(json.dumps(message), "general")

# Global connection manager instance
manager = ConnectionManager()

async def websocket_endpoint(websocket: WebSocket, channel: str = "general"):
    """WebSocket endpoint for real-time communication"""
    await manager.connect(websocket, channel)
    try:
        while True:
            # Keep connection alive and handle incoming messages
            data = await websocket.receive_text()
            
            # Handle ping/pong for connection health
            if data == "ping":
                await manager.send_personal_message("pong", websocket)
            else:
                # Echo back any other messages (can be extended for client commands)
                await manager.send_personal_message(f"Echo: {data}", websocket)
                
    except WebSocketDisconnect:
        manager.disconnect(websocket, channel)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(websocket, channel)