using Core.DTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.IRepository
{
    public interface ICommentRepository
    {
        Task<IEnumerable<CommentListDTO>> CommentLIST(int? movieID = null);
        Task<ResultDTO> CommentSAVE(int commentID, int userID, int movieID, string commentTitle, string comment);
        Task<ResultDTO> CommentDELETE(int commentID, int ActiveUserID);

    }
}
