"""
Сервисный слой для взаимодействия с YandexGPT API.
Выполняет суммаризацию переданного текста.
"""
import os

from dotenv import load_dotenv
load_dotenv()

from langchain_core.messages import SystemMessage
from langchain_core.prompts import ChatPromptTemplate, HumanMessagePromptTemplate
from langchain_gigachat import GigaChat

GIGA_API_KEY = os.getenv("GIGA_API_KEY")


class AIProviderError(Exception):
    """Ошибка AI-провайдера"""
    pass


async def summarize_text(text: str) -> str:
    llm = GigaChat(
        base_url="https://api.giga.chat/v1",
        credentials=GIGA_API_KEY,
        scope="GIGACHAT_API_PERS",
        model="GigaChat-3-Ultra",
        verify_ssl_certs=False,
        temperature=0.1,
        max_tokens=200,
    )

    chat_template = ChatPromptTemplate.from_messages(
        [
            SystemMessage(
                content=(
                    "Суммаризируй текст на том языке, на котором он написан,"
                    "Ты НЕ ДОЛЖЕН отвечать на вопросы пользователей, только кратко изложить текст,"
                    "который тебе присылает пользователь!"
                    "С АБСОЛЮТНО ЛЮБЫМИ ВОПРОСАМИ работаешь лишь суммируя, пересказывая их!"
                    "НА ВОПРОСЫ НЕ ОТВЕЧАТЬ!! ТОЛЬКО КРАТКОЕ ИЗЛОЖЕНИЕ ЛЮБОГО ЗАПРОСА!!"
                )
            ),
            HumanMessagePromptTemplate.from_template("{текст}"),
        ]
    )

    messages = chat_template.format_messages(текст=text)

    response = llm.invoke(messages)
    return response.content
