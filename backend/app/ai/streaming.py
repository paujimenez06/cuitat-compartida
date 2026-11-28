"""Incrementally extract complete objects from the top-level messages array."""
import json

class MessageParser:
    def __init__(self):
        self.buffer = ''
        self.offset = None
        self.done = False
        self.decoder = json.JSONDecoder()

    def feed(self, text):
        self.buffer += text
        if len(self.buffer) > 100_000:
            raise ValueError('Resposta massa llarga.')
        if self.offset is None:
            self.offset = self._array_start()
            if self.offset is None:
                return []
        messages = []
        while not self.done:
            while self.offset < len(self.buffer) and self.buffer[self.offset] in ' \r\n\t,':
                self.offset += 1
            if self.offset == len(self.buffer):
                break
            if self.buffer[self.offset] == ']':
                self.done = True
                break
            try:
                value, end = self.decoder.raw_decode(self.buffer, self.offset)
            except ValueError:
                break
            if not isinstance(value, dict):
                raise ValueError('Missatge no vàlid.')
            messages.append(value)
            self.offset = end
        return messages


    def _array_start(self):
        # Only inspect top-level keys; nested text may itself contain "messages".
        offset = len(self.buffer) - len(self.buffer.lstrip())
        if offset >= len(self.buffer) or self.buffer[offset] != '{':
            return None
        offset += 1
        while offset < len(self.buffer):
            while offset < len(self.buffer) and self.buffer[offset].isspace():
                offset += 1
            try:
                key, offset = self.decoder.raw_decode(self.buffer, offset)
            except ValueError:
                return None
            while offset < len(self.buffer) and self.buffer[offset].isspace():
                offset += 1
            if offset >= len(self.buffer) or self.buffer[offset] != ':':
                return None
            offset += 1
            while offset < len(self.buffer) and self.buffer[offset].isspace():
                offset += 1
            if key == 'messages':
                if offset < len(self.buffer) and self.buffer[offset] == '[':
                    return offset + 1
                return None
            try:
                _, offset = self.decoder.raw_decode(self.buffer, offset)
            except ValueError:
                return None
            while offset < len(self.buffer) and self.buffer[offset].isspace():
                offset += 1
            if offset >= len(self.buffer) or self.buffer[offset] != ',':
                return None
            offset += 1
        return None
